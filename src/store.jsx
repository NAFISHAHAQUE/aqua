import {createContext,useContext,useEffect,useState,useCallback} from 'react';
import {LIMITS,T} from './data.js';import {api} from './api.js';
const Ctx=createContext();export const useApp=()=>useContext(Ctx);
const ls=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch{return d}};
export function Provider({children}){
  const [lang,setLang]=useState(ls('lang','en')),[dark,setDark]=useState(ls('dark',false)),[a11y,setA11y]=useState(ls('a11y',false)),[limits,setL]=useState(ls('limits',LIMITS));
  const [user,setUser]=useState(ls('user',null)),[sites,setSites]=useState([]),[readings,setReadings]=useState([]),[offline,setOffline]=useState(false),[ready,setReady]=useState(false);
  const [savedSites,setSavedSites]=useState(()=>{const ids=ls('savedSites',[]);return Array.isArray(ids)?ids.filter(id=>typeof id==='string'):[]});
  useEffect(()=>{const c=document.documentElement.classList;c.toggle('dark',dark);c.toggle('a11y',a11y);localStorage.setItem('dark',JSON.stringify(dark));localStorage.setItem('a11y',JSON.stringify(a11y));localStorage.setItem('lang',JSON.stringify(lang))},[dark,a11y,lang]);
  useEffect(()=>{localStorage.setItem('savedSites',JSON.stringify(savedSites))},[savedSites]);
  const load=useCallback(async()=>{try{const [s,r]=await Promise.all([api('/sites'),api('/readings')]);setSites(s);setReadings(r);setOffline(false)}catch{setOffline(true)}},[]);
  const logout=()=>{localStorage.removeItem('token');localStorage.removeItem('user');setUser(null)};
  useEffect(()=>{(async()=>{if(localStorage.getItem('token')){try{await api('/me')}catch(e){if(!/fetch|Failed/i.test(e.message))logout()}}await load();setReady(true)})()},[load]);
  const setAuth=(token,u)=>{localStorage.setItem('token',token);localStorage.setItem('user',JSON.stringify(u));setUser(u);load()};
  const setLimits=l=>{setL(l);localStorage.setItem('limits',JSON.stringify(l))};
  const toggleSavedSite=useCallback(id=>{if(typeof id!=='string'||!id)return;setSavedSites(current=>current.includes(id)?current.filter(saved=>saved!==id):[...current,id])},[]);
  const t=k=>T[lang][k]||T.en[k]||k;
  return <Ctx.Provider value={{lang,setLang,dark,setDark,a11y,setA11y,limits,setLimits,user,setAuth,logout,sites,readings,savedSites,toggleSavedSite,load,offline,ready,t}}>{children}</Ctx.Provider>;
}
