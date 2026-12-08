import {lazy,Suspense} from 'react';
import {Routes,Route,useLocation} from 'react-router-dom';
import {AnimatePresence,motion} from 'framer-motion';
import {Navbar,Footer,Guard,W,Shell,Chatbot} from './components.jsx';import {useApp} from './store.jsx';
import {Home,StatusPage,Advisor,Purification,About,Login,Community,Contact,Simulator,SafetyCheck,Compare} from './pages.jsx';
const WaterGlobe=lazy(()=>import('./WaterGlobe.jsx'));
import {Overview,Dashboard,RiskMap,Alerts,Reports,Entry,Verify,Filters,Complaints,Reminders,Users} from './panel.jsx';
const STAFF=['lab','admin'],ALL=['citizen','field','lab','admin'],S=(roles,el)=><Guard roles={roles}><Shell>{el}</Shell></Guard>;
export default function App(){const loc=useLocation(),{offline}=useApp();
  return <><div aria-hidden="true" className={'page-background'+(loc.pathname==='/'?'':' page-background-on')}/><Navbar/>{offline&&<div className="text-center text-sm py-2 text-white" style={{background:'#dc2626'}}>Backend not reachable. Start it with <b>npm run all</b>.</div>}
  <AnimatePresence mode="wait"><motion.main key={loc.pathname} className="relative z-[1]" initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:.25}} style={{minHeight:'70vh'}}>
    <Routes location={loc}><Route path="/" element={<Home/>}/><Route path="/status" element={<StatusPage/>}/><Route path="/compare" element={<Compare/>}/><Route path="/globe" element={<Suspense fallback={<div className="text-center p-8 muted">Loading world globe…</div>}><WaterGlobe/></Suspense>}/><Route path="/advisor" element={<Advisor/>}/><Route path="/purification" element={<Purification/>}/><Route path="/community" element={<Community/>}/><Route path="/about" element={<About/>}/><Route path="/contact" element={<Contact/>}/><Route path="/login" element={<Login/>}/><Route path="/simulator" element={<Simulator/>}/><Route path="/check" element={<SafetyCheck/>}/>
      <Route path="/app" element={S(ALL,<Overview/>)}/><Route path="/dashboard" element={S(STAFF,<Dashboard/>)}/><Route path="/map" element={S(STAFF,<RiskMap/>)}/><Route path="/alerts" element={S(STAFF,<Alerts/>)}/><Route path="/reports" element={S(STAFF,<Reports/>)}/>
      <Route path="/entry" element={S(['field','lab','admin'],<Entry/>)}/><Route path="/verify" element={S(STAFF,<Verify/>)}/><Route path="/filters" element={S(['field','lab','admin'],<Filters/>)}/><Route path="/complaints" element={S(ALL,<Complaints/>)}/><Route path="/reminders" element={S(ALL,<Reminders/>)}/><Route path="/users" element={S(['admin'],<Users/>)}/>
      <Route path="*" element={<W><h2 className="text-3xl font-bold text-center">Page not found</h2></W>}/></Routes></motion.main></AnimatePresence><Footer/><Chatbot/></>}
