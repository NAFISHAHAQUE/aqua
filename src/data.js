import {jsPDF} from 'jspdf';
// Limits are indicative, aligned with BIS IS 10500 / WHO guidelines. Editable on the Alerts page. Verify against current editions.
export const LIMITS={ph:{min:6.5,max:8.5,u:'',n:'pH'},turbidity:{max:5,u:'NTU',n:'Turbidity'},tds:{max:500,u:'mg/L',n:'TDS'},temp:{max:35,u:'°C',n:'Temperature'},lead:{max:10,u:'µg/L',n:'Lead'},arsenic:{max:10,u:'µg/L',n:'Arsenic'},iron:{max:0.3,u:'mg/L',n:'Iron'}};
export const KEYS=Object.keys(LIMITS);
export const COLOR={safe:'#059669',warning:'#d97706',unsafe:'#dc2626'};
export const ROLES={admin:'Administrator',lab:'Lab technician',field:'Field worker',citizen:'Citizen'};
const has=v=>v!==null&&v!==undefined&&v!=='';
export const bad=(k,v,L=LIMITS)=>has(v)&&(v>L[k].max||(L[k].min!==undefined&&v<L[k].min));
export const evaluate=(r,L=LIMITS)=>{const v=KEYS.filter(k=>bad(k,r[k],L));const hv=v.some(k=>k==='lead'||k==='arsenic');return{v,status:!v.length?'safe':(v.length>1||hv)?'unsafe':'warning'}};
// AquaScore: indicative 0-100 project score, NOT an official certification
export const scoreBreakdown=(r,L=LIMITS)=>{
  const items=KEYS.filter(k=>has(r[k])).map(key=>({key,value:r[key],weight:key==='lead'||key==='arsenic'?2:1,penalty:Math.min(1,key==='ph'?Math.max(0,(Math.abs(r.ph-7.5)-1)/1.5):Math.max(0,(r[key]/L[key].max-.6)/.9))}));
  const totalWeight=items.reduce((sum,item)=>sum+item.weight,0),totalPenalty=items.reduce((sum,item)=>sum+item.weight*item.penalty,0);
  return{score:totalWeight?Math.round(100-totalPenalty/totalWeight*100):0,items:items.map(item=>({...item,deduction:totalWeight?item.weight*item.penalty/totalWeight*100:0}))};
};
export const aquaScore=(r,L=LIMITS)=>scoreBreakdown(r,L).score;
export const predict=(h,k,ahead)=>{const pts=h.filter(r=>has(r[k]));const n=pts.length;if(n<4)return null;const mx=(n-1)/2,ys=pts.map(r=>r[k]),my=ys.reduce((a,b)=>a+b)/n;const sl=ys.reduce((a,y,i)=>a+(i-mx)*(y-my),0)/ys.reduce((a,_,i)=>a+(i-mx)**2,0);return{slope:sl,next:+(ys[n-1]+sl*ahead).toFixed(2)}};
export const byDate=(a,b)=>new Date(a.date)-new Date(b.date);
export const siteRead=(rs,id)=>rs.filter(r=>r.siteId===id&&r.status==='verified').sort(byDate);
export const latest=(rs,id)=>siteRead(rs,id).at(-1);
export const advise=r=>{const o=[],n=k=>has(r[k])?+r[k]:null;
  if(n('ph')!==null&&r.ph<6.5)o.push(['pH','Acidic water (common near mine drainage). Acidic water can also dissolve metals such as lead from pipes and soil.','Neutralise with a limestone/calcite bed or soda-ash dosing, then re-test pH.']);
  if(n('ph')!==null&&r.ph>8.5)o.push(['pH','Alkaline water.','Check the source; correct pH with mild acid dosing or blend with other water.']);
  if(n('turbidity')!==null&&r.turbidity>5)o.push(['Turbidity','Suspended mud or silt; it also shields germs from disinfection.','Sedimentation, then sand/cartridge filtration; use a coagulant such as alum if very cloudy.']);
  if(n('tds')!==null&&r.tds>500)o.push(['TDS','High dissolved salts and minerals.','Reverse osmosis (RO) or blending with low-TDS water. Plan reuse of RO reject water.']);
  if(n('iron')!==null&&r.iron>.3)o.push(['Iron','Iron causes staining, taste and clogging.','Aeration/oxidation followed by filtration.']);
  if(n('arsenic')!==null&&r.arsenic>10)o.push(['Arsenic','Arsenic is toxic over long exposure and cannot be seen or tasted.','Adsorption media (iron-based or activated alumina) or RO. Dispose of spent media safely. Confirm with a lab.']);
  if(n('lead')!==null&&r.lead>10)o.push(['Lead','Lead is harmful, especially to children and pregnant women.','RO or ion-exchange / certified lead-removal filter. Find the source (soil, pipes, acidic water). Confirm with a lab.']);
  if(n('temp')!==null&&r.temp>35)o.push(['Temperature','Warm water allows microbes to grow faster.','Store in shaded, covered tanks.']);
  const train=['Sediment filter'];if(r.iron>.3)train.push('Aeration');train.push('Activated carbon');if(r.tds>500||r.lead>10||r.arsenic>10)train.push('RO / adsorption media');if(r.ph<6.5||r.ph>8.5)train.push('pH correction');train.push('UV-C disinfection','Safe storage');
  return{items:o,train}};
export const dl=(name,blob)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()};
export const csvExport=(site,rows)=>dl(site.id+'-readings.csv',new Blob([['date,site,source,status,'+KEYS.join(',')].concat(rows.map(r=>[r.date,site.name,r.sample?'sample':r.source,r.status,...KEYS.map(k=>r[k]??'')].join(','))).join('\n')],{type:'text/csv'}));
export const pdf=(site,r)=>{const e=evaluate(r),d=new jsPDF();d.setFontSize(18);d.text('AquaGuard Water Quality Report',14,18);d.setFontSize(10);d.text('Data source: '+(r.sample?'SAMPLE DATA':r.source+' entry, '+r.status),14,26);
  d.setFontSize(12);d.text(site.name+' ('+site.type+')  |  Reading date: '+new Date(r.date).toLocaleDateString(),14,38);d.text('AquaScore (indicative): '+aquaScore(r)+'/100   Status: '+e.status.toUpperCase(),14,48);
  KEYS.forEach((k,i)=>d.text(LIMITS[k].n+': '+(r[k]??'not tested')+' '+LIMITS[k].u+'   (limit '+(LIMITS[k].min!==undefined?LIMITS[k].min+'-':'max ')+LIMITS[k].max+')'+(bad(k,r[k])?'   OUT OF RANGE':''),14,62+i*8));
  d.setFontSize(9);d.text(d.splitTextToSize('Limits are indicative (BIS IS 10500 / WHO). AquaScore is a project score, not an official certification. Laboratory testing is required to confirm heavy metal contamination and before declaring water safe to drink.',180),14,132);d.save(site.id+'-report.pdf')};
export const T={en:{home:'Home',status:'Water Status',advisor:'Treatment Advisor',pur:'Purification',about:'About & Roles',login:'Login',community:'Community',contact:'Contact',tools:'Tools',sim:'Plant Simulator',check:'Safety Check',compare:'Compare locations',globe:'Water Globe',logout:'Logout',work:'Workspace',h1:'Water Quality Monitoring — Remote Water Monitoring',explore:'Explore monitoring',check:'Check Water Quality',safe:'Safe',warning:'Warning',unsafe:'Unsafe',emerg:'Emergency water guidance',emergTxt:'If water may be contaminated, do not drink it. Use an alternative safe source (sealed or properly treated water) and contact your local health or water department. Boiling kills germs but does NOT remove lead, arsenic or other heavy metals. Get the water tested in a laboratory before using it again.'},
hi:{home:'होम',status:'पानी की स्थिति',advisor:'उपचार सलाहकार',pur:'शुद्धिकरण',about:'परिचय और भूमिकाएं',login:'लॉगिन',community:'समुदाय',contact:'संपर्क',tools:'उपकरण',sim:'प्लांट सिमुलेटर',check:'सुरक्षा जांच',compare:'स्थानों की तुलना',globe:'जल ग्लोब',logout:'लॉगआउट',work:'कार्यक्षेत्र',h1:'जल गुणवत्ता निगरानी — दूरस्थ जल निगरानी',explore:'निगरानी देखें',check:'पानी की गुणवत्ता जांचें',safe:'सुरक्षित',warning:'चेतावनी',unsafe:'असुरक्षित',emerg:'आपातकालीन जल मार्गदर्शन',emergTxt:'यदि पानी दूषित हो सकता है तो उसे न पिएं। सुरक्षित विकल्प (सीलबंद या ठीक से उपचारित पानी) का उपयोग करें और स्थानीय स्वास्थ्य या जल विभाग से संपर्क करें। उबालने से कीटाणु मरते हैं, लेकिन सीसा, आर्सेनिक जैसी भारी धातुएं नहीं हटतीं। दोबारा उपयोग से पहले प्रयोगशाला में जांच कराएं।'}};

export const filterState=f=>{const el=(Date.now()-new Date(f.installedAt))/864e5,pct=Math.min(100,Math.round(el/f.lifeDays*100)),left=Math.ceil(f.lifeDays-el);return{pct,left,label:left<0?'Overdue':pct>=85?'Replace soon':'Good',color:left<0?COLOR.unsafe:pct>=85?COLOR.warning:COLOR.safe}};
