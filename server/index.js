import express from 'express';import cors from 'cors';import fs from 'fs';import path from 'path';import crypto from 'crypto';import jwt from 'jsonwebtoken';import bcrypt from 'bcryptjs';import mongoose from 'mongoose';
const production=process.env.NODE_ENV==='production';
const requiredEnv=['MONGO_URI','JWT_SECRET','DEVICE_KEY','ADMIN_EMAIL','ADMIN_PASSWORD'];
const missingEnv=production?requiredEnv.filter(k=>!process.env[k]):[];
if(missingEnv.length)throw new Error(`Missing required production environment variables: ${missingEnv.join(', ')}`);
if(production&&process.env.ADMIN_PASSWORD.length<12)throw new Error('ADMIN_PASSWORD must be at least 12 characters in production');
if(production&&!/^\S+@\S+\.\S+$/.test(process.env.ADMIN_EMAIL))throw new Error('ADMIN_EMAIL must be a valid email address in production');
const SECRET=process.env.JWT_SECRET||'dev-secret-change-me',KEYS=['ph','turbidity','tds','temp','lead','arsenic','iron'],CORE=['ph','turbidity','tds','temp'],COLS=['users','sites','readings','complaints','feedback','filters','reminders'];
// Storage: MongoDB when MONGO_URI is set, otherwise a local data.json file (same interface)
const useMongo=!!process.env.MONGO_URI,db={},M={};
if(!production&&fs.existsSync('data.json'))Object.assign(db,JSON.parse(fs.readFileSync('data.json')));COLS.forEach(c=>db[c]??=[]);
if(useMongo){await mongoose.connect(process.env.MONGO_URI);console.log('MongoDB connected');COLS.forEach(c=>M[c]=mongoose.model(c,new mongoose.Schema({},{strict:false})))}
const save=()=>{if(!useMongo)fs.writeFileSync('data.json',JSON.stringify(db))};
const clean=d=>{if(d){delete d._id;delete d.__v}return d};
const S={all:async c=>useMongo?(await M[c].find().lean()).map(clean):db[c],
 add:async(c,d)=>{d={id:crypto.randomUUID(),...d};if(useMongo)await M[c].create(d);else{db[c].push(d);save()}return d},
 upd:async(c,id,p)=>{if(useMongo)return clean(await M[c].findOneAndUpdate({id},p,{new:true}).lean());const d=db[c].find(x=>x.id===id);if(d){Object.assign(d,p);save()}return d}};
const SEED=[{id:'rampur',name:'Rampur Village',type:'Rural',pos:[27.2,78.0],base:{ph:7.4,turbidity:2.1,tds:340,temp:26,lead:3,arsenic:2,iron:.12}},{id:'sundarpur',name:'Sundarpur Village',type:'Rural',pos:[25.6,81.9],base:{ph:7.8,turbidity:3.2,tds:430,temp:27,lead:5,arsenic:6,iron:.2}},{id:'kalapahar',name:'Kala Pahar Mining Colony',type:'Mining',pos:[23.7,86.2],base:{ph:5.9,turbidity:9,tds:1150,temp:30,lead:34,arsenic:18,iron:1.4}},{id:'lohakhet',name:'Lohakhet Mine Hamlet',type:'Mining',pos:[15.2,76.9],base:{ph:6.3,turbidity:6.5,tds:820,temp:31,lead:14,arsenic:8,iron:.8}},{id:'koylanagar',name:'Koyla Nagar Mine Fringe',type:'Mining',pos:[22.2,83.4],base:{ph:6.8,turbidity:4.4,tds:610,temp:29,lead:9,arsenic:11,iron:.45}}];
if(!(await S.all('sites')).length){for(const s of SEED){await S.add('sites',{id:s.id,name:s.name,type:s.type,pos:s.pos});
  for(let i=0;i<14;i++){const r={siteId:s.id,date:new Date(Date.now()-(13-i)*864e5).toISOString(),source:'sample',sample:true,status:'verified',by:'seed',byName:'Sample data'};KEYS.forEach((k,j)=>r[k]=+(s.base[k]*(1+Math.sin(i/3+j)*.06+Math.sin(i*12.9+j*78.2+s.id.length)*.025)).toFixed(2));await S.add('readings',r)}}}
if(!(await S.all('users')).length){
  const initialUsers=production
    ?[['Admin Officer',process.env.ADMIN_EMAIL.toLowerCase(),process.env.ADMIN_PASSWORD,'admin']]
    :[['Admin Officer','admin@aquaguard.test','admin123','admin'],['Lab Technician','lab@aquaguard.test','lab123','lab'],['Field Worker','field@aquaguard.test','field123','field'],['Village Citizen','citizen@aquaguard.test','citizen123','citizen']];
  for(const [name,email,pw,role] of initialUsers)await S.add('users',{name,email,role,hash:bcrypt.hashSync(pw,8)});
}
if(!(await S.all('filters')).length){let i=0;for(const s of await S.all('sites')){for(const [n,life,off] of [['Sediment cartridge',120,70],['Activated carbon',270,150],['RO membrane',540,200],['UV-C lamp',365,300]])await S.add('filters',{siteId:s.id,name:n,lifeDays:life,installedAt:new Date(Date.now()-(off+i*17)*864e5).toISOString()});i++}}
const app=express();app.use(cors(),express.json({limit:'2mb'}));
const who=req=>{try{return jwt.verify((req.get('authorization')||'').replace('Bearer ',''),SECRET)}catch{return null}};
const auth=roles=>(req,res,next)=>{const u=who(req);if(!u)return res.status(401).json({error:'Please login first'});if(roles&&!roles.includes(u.role))return res.status(403).json({error:'Your role is not allowed to do this'});req.user=u;next()};
const sign=u=>({token:jwt.sign({id:u.id,name:u.name,email:u.email,role:u.role},SECRET,{expiresIn:'7d'}),user:{id:u.id,name:u.name,email:u.email,role:u.role}});
app.post('/api/auth/register',async(req,res)=>{const{name,email,password}=req.body||{};if(!name||name.trim().length<2||!/^\S+@\S+\.\S+$/.test(email||'')||(password||'').length<6)return res.status(400).json({error:'Enter name, valid email and a password of 6+ characters'});
  if((await S.all('users')).some(u=>u.email===email.toLowerCase()))return res.status(400).json({error:'Email already registered'});res.status(201).json(sign(await S.add('users',{name:name.trim(),email:email.toLowerCase(),role:'citizen',hash:bcrypt.hashSync(password,8)})))});
app.post('/api/auth/login',async(req,res)=>{const{email,password}=req.body||{};const u=(await S.all('users')).find(x=>x.email===(email||'').toLowerCase());if(!u||!bcrypt.compareSync(password||'',u.hash))return res.status(401).json({error:'Wrong email or password'});res.json(sign(u))});
app.get('/api/me',auth(),(req,res)=>res.json(req.user));
app.get('/api/sites',async(q,r)=>r.json(await S.all('sites')));
app.get('/api/readings',async(req,res)=>{const u=who(req),all=await S.all('readings'),staff=u&&['lab','admin'].includes(u.role),visible=all.filter(r=>staff||r.status==='verified'||(u&&r.by===u.id));res.json(visible.map(r=>{if(staff)return{...r,history:r.history||[]};const{history,...publicReading}=r;return publicReading}))});
const num=v=>v===''||v==null?null:Number.isFinite(+v)?+v:NaN;
const mk=(b,u,siteId,source)=>{const r={siteId,date:b.date?new Date(b.date).toISOString():new Date().toISOString(),source,status:['lab','admin'].includes(u.role)?'verified':'submitted',by:u.id,byName:u.name,notes:String(b.notes||'').slice(0,200)};
  for(const k of KEYS){const v=num(b[k]);if(Number.isNaN(v)||(v===null&&CORE.includes(k)))return null;r[k]=v}return isNaN(new Date(r.date))?null:r};
app.post('/api/readings',auth(['field','lab','admin']),async(req,res)=>{const sites=await S.all('sites');if(!sites.some(s=>s.id===req.body.siteId))return res.status(400).json({error:'Choose a valid location'});const r=mk(req.body,req.user,req.body.siteId,'manual');if(!r)return res.status(400).json({error:'pH, turbidity, TDS and temperature are required numbers'});res.status(201).json(await S.add('readings',r))});
app.post('/api/readings/bulk',auth(['field','lab','admin']),async(req,res)=>{const sites=await S.all('sites');let ok=0,skipped=0;for(const row of req.body.rows||[]){const s=sites.find(x=>x.id===row.site||x.name.toLowerCase()===String(row.site).toLowerCase());const r=s&&mk(row,req.user,s.id,'csv');if(r){await S.add('readings',r);ok++}else skipped++}res.json({added:ok,skipped})});
app.patch('/api/readings/:id',auth(['lab','admin']),async(req,res)=>{
  const b=req.body||{},p={},current=(await S.all('readings')).find(r=>r.id===req.params.id);
  if(!current)return res.status(404).json({error:'Reading not found'});
  if(b.status!==undefined&&!['verified','rejected'].includes(b.status))return res.status(400).json({error:'Invalid reading status'});
  if(b.status)p.status=b.status;
  for(const k of['lead','arsenic','iron']){if(b[k]!==undefined){const v=num(b[k]);if(Number.isNaN(v))return res.status(400).json({error:'Invalid '+k});p[k]=v;p.source='lab'}}
  if(b.staffNote!==undefined&&typeof b.staffNote!=='string')return res.status(400).json({error:'Invalid staff note'});
  const note=String(b.staffNote||'').trim().slice(0,300),action=b.status||'updated';
  p.history=[...(current.history||[]),{action,note,by:req.user.name,at:new Date().toISOString()}];
  p.verifiedBy=req.user.name;
  res.json(await S.upd('readings',req.params.id,p))
});
app.get('/api/complaints',auth(),async(req,res)=>{const all=await S.all('complaints');res.json(['lab','admin'].includes(req.user.role)?all:all.filter(c=>c.userId===req.user.id))});
app.post('/api/complaints',auth(),async(req,res)=>{
  const{siteId,type,description,imageData,coords}=req.body||{},site=(await S.all('sites')).find(s=>s.id===siteId);
  if(!site||!type||(description||'').trim().length<10)return res.status(400).json({error:'Choose a valid location, problem type and describe the problem (10+ characters)'});
  if(imageData!==undefined&&(typeof imageData!=='string'||imageData.length>500000||!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(imageData)))return res.status(400).json({error:'Photo must be a JPEG, PNG or WebP image smaller than 500 KB'});
  const exact=coords&&Number.isFinite(+coords.lat)&&Number.isFinite(+coords.lon)&&+coords.lat>=-90&&+coords.lat<=90&&+coords.lon>=-180&&+coords.lon<=180;
  const position=exact?{lat:+coords.lat,lon:+coords.lon,source:'gps'}:site.pos?{lat:site.pos[0],lon:site.pos[1],source:'site'}:null;
  res.status(201).json(await S.add('complaints',{siteId,type,description:description.trim(),...(imageData?{imageData}:{}),...(position?{coords:position}:{}),status:'reported',userId:req.user.id,userName:req.user.name,createdAt:new Date().toISOString()}))
});
app.patch('/api/complaints/:id',auth(['lab','admin']),async(req,res)=>{if(!['reported','assigned','testing','treated','closed'].includes(req.body.status))return res.status(400).json({error:'Bad status'});res.json(await S.upd('complaints',req.params.id,{status:req.body.status}))});
app.get('/api/reminders',auth(),async(q,r)=>r.json(await S.all('reminders')));
app.post('/api/reminders',auth(['field','lab','admin']),async(req,res)=>{
  const{siteId,dueAt,intervalDays}=req.body||{},sites=await S.all('sites'),due=new Date(dueAt),days=Number(intervalDays);
  if(!sites.some(s=>s.id===siteId)||!dueAt||!Number.isFinite(due.getTime())||!Number.isInteger(days)||days<1||days>3650)return res.status(400).json({error:'Choose a location, valid due date and interval from 1 to 3650 days'});
  res.status(201).json(await S.add('reminders',{siteId,dueAt:due.toISOString(),intervalDays:days,createdBy:req.user.name,createdAt:new Date().toISOString(),lastCompletedAt:null}))
});
app.patch('/api/reminders/:id/complete',auth(['field','lab','admin']),async(req,res)=>{
  const reminder=(await S.all('reminders')).find(r=>r.id===req.params.id);
  if(!reminder)return res.status(404).json({error:'Reminder not found'});
  const completedAt=new Date(),dueAt=new Date(completedAt.getTime()+reminder.intervalDays*864e5).toISOString();
  res.json(await S.upd('reminders',req.params.id,{dueAt,lastCompletedAt:completedAt.toISOString(),completedBy:req.user.name}))
});
app.get('/api/users',auth(['admin']),async(q,r)=>r.json((await S.all('users')).map(({hash,...u})=>u)));
app.patch('/api/users/:id',auth(['admin']),async(req,res)=>{if(!['admin','lab','field','citizen'].includes(req.body.role))return res.status(400).json({error:'Bad role'});const{hash,...u}=await S.upd('users',req.params.id,{role:req.body.role});res.json(u)});
app.post('/api/feedback',async(req,res)=>{const{type,name,email,location,message}=req.body||{};if((name||'').trim().length<2||!/^\S+@\S+\.\S+$/.test(email||'')||!(location||'').trim()||(message||'').trim().length<10)return res.status(400).json({error:'Please fill name, a valid email, location and a message of 10+ characters'});await S.add('feedback',{type:type||'Contact',name,email,location,message,at:new Date().toISOString()});res.status(201).json({ok:true})});
app.get('/api/filters',auth(['field','lab','admin']),async(q,r)=>r.json(await S.all('filters')));
app.post('/api/filters',auth(['lab','admin']),async(req,res)=>{const{siteId,name,lifeDays}=req.body||{};if(!siteId||!name||!(+lifeDays>0))return res.status(400).json({error:'Choose location, filter and life in days'});res.status(201).json(await S.add('filters',{siteId,name,lifeDays:+lifeDays,installedAt:new Date().toISOString()}))});
app.patch('/api/filters/:id/replace',auth(['field','lab','admin']),async(req,res)=>res.json(await S.upd('filters',req.params.id,{installedAt:new Date().toISOString()})));
// Future IoT: a real device posts here; readings enter the same verification workflow
app.post('/api/sensor-readings',async(req,res)=>{if(req.get('x-device-key')!==(process.env.DEVICE_KEY||'demo-key'))return res.status(401).json({error:'bad key'});const r=mk(req.body,{id:'device',name:'IoT sensor',role:'field'},req.body.siteId,'sensor');if(!r)return res.status(400).json({error:'invalid reading'});res.status(201).json(await S.add('readings',r))});
app.use('/api',(req,res)=>res.status(404).json({error:'Not found'}));
app.use(express.static(path.resolve('dist')));
app.get('*',(req,res)=>res.sendFile(path.resolve('dist/index.html')));
app.listen(process.env.PORT||5000,()=>console.log('AquaGuard API on http://localhost:5000 ('+(useMongo?'MongoDB':'data.json file store')+')'));
