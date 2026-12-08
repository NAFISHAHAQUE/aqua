import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Globe2,MapPin,Move3d,RotateCcw} from 'lucide-react';
import {feature} from 'topojson-client';
import worldTopology from 'world-atlas/countries-110m.json';
import {useApp} from './store.jsx';
import {COLOR,KEYS,LIMITS,evaluate,latest,aquaScore} from './data.js';
import {W,Head,Status,SampleTag,Empty} from './components.jsx';

const GlobeCanvas=lazy(()=>import('react-globe.gl'));
const statusColor={safe:COLOR.safe,warning:COLOR.warning,unsafe:COLOR.unsafe,no_data:'#94a3b8'};
const worldCountries=feature(worldTopology,worldTopology.objects.countries).features;

function distanceKm(a,b){
  const rad=n=>n*Math.PI/180,lat=rad(b[0]-a[0]),lng=rad(b[1]-a[1]);
  const x=Math.sin(lat/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(lng/2)**2;
  return 6371*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x));
}

function coordinateText(lat,lng){
  return `${Math.abs(lat).toFixed(1)}°${lat>=0?'N':'S'}, ${Math.abs(lng).toFixed(1)}°${lng>=0?'E':'W'}`;
}

export default function WaterGlobe(){
  const {sites,readings,limits}=useApp();
  const globeRef=useRef(null),containerRef=useRef(null);
  const [dimensions,setDimensions]=useState({width:640,height:520});
  const [cursor,setCursor]=useState(null),[hoveredCountry,setHoveredCountry]=useState('');
  const points=useMemo(()=>sites.filter(site=>Array.isArray(site.pos)&&site.pos.length===2&&site.pos.every(Number.isFinite)).map(site=>{
    const reading=latest(readings,site.id),status=reading?evaluate(reading,limits).status:'no_data';
    return{site,reading,status,lat:site.pos[0],lng:site.pos[1]};
  }),[sites,readings,limits]);
  const nearest=useMemo(()=>{
    if(!cursor||!points.length)return null;
    return points.map(point=>({point,distance:distanceKm([cursor.lat,cursor.lng],point.site.pos)})).sort((a,b)=>a.distance-b.distance)[0];
  },[cursor,points]);

  useEffect(()=>{
    const element=containerRef.current;
    if(!element)return;
    const resize=()=>setDimensions({width:Math.max(1,element.clientWidth),height:Math.max(1,element.clientHeight)});
    resize();
    if(typeof ResizeObserver==='undefined'){
      window.addEventListener('resize',resize);
      return()=>window.removeEventListener('resize',resize);
    }
    const observer=new ResizeObserver(resize);
    observer.observe(element);
    return()=>observer.disconnect();
  },[]);

  function updateCursor(coords){
    if(!coords||!Number.isFinite(coords.lat)||!Number.isFinite(coords.lng)){setCursor(null);return}
    const next={lat:+coords.lat.toFixed(1),lng:+coords.lng.toFixed(1)};
    setCursor(current=>current&&Math.abs(current.lat-next.lat)<.2&&Math.abs(current.lng-next.lng)<.2?current:next);
  }
  function handlePointerMove(event){
    const bounds=containerRef.current?.getBoundingClientRect();
    if(!bounds||!globeRef.current)return;
    updateCursor(globeRef.current.toGlobeCoords(event.clientX-bounds.left,event.clientY-bounds.top));
  }
  function focusPoint(point){
    updateCursor({lat:point.lat,lng:point.lng});
    globeRef.current?.pointOfView({lat:point.lat,lng:point.lng,altitude:1.65},650);
  }
  function focusWorld(){
    globeRef.current?.pointOfView({lat:15,lng:0,altitude:2.5},650);
    setCursor(null);
    setHoveredCountry('');
  }
  function focusSites(){
    globeRef.current?.pointOfView({lat:23,lng:81,altitude:1.85},650);
    setCursor(null);
    setHoveredCountry('');
  }

  return <W>
    <Head tag="Water globe" title="Explore places across the world" sub="Rotate the globe and move over any country to see its name. Water readings appear only for AquaGuard's monitored sites."/>
    <div className="card mb-4">
      <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)] gap-4 items-center">
        <div ref={containerRef} className="relative h-[380px] sm:h-[500px] xl:h-[620px] min-w-0 overflow-hidden rounded-2xl" onPointerMove={handlePointerMove} aria-label="Interactive water monitoring globe">
          <Suspense fallback={<div className="h-full grid place-items-center muted">Loading interactive globe…</div>}>
            <GlobeCanvas
              ref={globeRef}
              width={dimensions.width}
              height={dimensions.height}
              globeImageUrl="/images/earth-blue-marble.jpg"
              bumpImageUrl="/images/earth-topology.png"
              backgroundColor="rgba(0,0,0,0)"
              showGraticules
              atmosphereColor="#51b8d2"
              atmosphereAltitude={0.14}
              polygonsData={worldCountries}
              polygonCapColor={()=>'rgba(8,127,115,0.12)'}
              polygonSideColor={()=>'rgba(8,127,115,0.03)'}
              polygonStrokeColor={()=>'rgba(225,245,248,0.7)'}
              polygonAltitude={0.001}
              polygonLabel={country=>country.properties.name}
              onPolygonHover={country=>setHoveredCountry(country?.properties?.name||'')}
              onPolygonClick={country=>setHoveredCountry(country?.properties?.name||'')}
              pointsData={points}
              pointLat="lat"
              pointLng="lng"
              pointColor={point=>statusColor[point.status]}
              pointAltitude={0.025}
              pointRadius={0.48}
              pointResolution={16}
              pointLabel={point=>`${point.site.name} · ${point.status==='no_data'?'No verified reading':point.status.toUpperCase()}`}
              pointsMerge={false}
              ringsData={points}
              ringLat="lat"
              ringLng="lng"
              ringColor={point=>statusColor[point.status]}
              ringMaxRadius={1.7}
              ringPropagationSpeed={1.2}
              ringRepeatPeriod={1800}
              onGlobeReady={()=>globeRef.current?.pointOfView({lat:15,lng:0,altitude:2.5},0)}
              onGlobeClick={coords=>updateCursor(coords)}
              onPointClick={point=>focusPoint(point)}
            />
          </Suspense>
          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-slate-950/75 px-3 py-1.5 text-xs text-white"><Move3d size={14}/>Drag to rotate · scroll to zoom</div>
        </div>
        <aside className="rounded-2xl p-4 sm:p-5" style={{background:'var(--soft)',minHeight:260}} aria-live="polite">
          <div className="flex items-center gap-2 text-sm font-semibold"><MapPin size={17} className="text-teal-600"/>Water conditions</div>
          {cursor&&<div className="mt-3 text-xs muted">Place under cursor · <b className="text-[var(--ink)]">{hoveredCountry||'Ocean / international waters'}</b></div>}
          {!cursor?<p className="muted text-sm mt-4">Move over any country to see its name. Choose a monitored site below for its reading. On touch screens, tap the globe.</p>:!nearest?<p className="muted text-sm mt-4">No geolocated monitoring sites are available yet.</p>:<>
            <div className="mt-3 text-xs muted">Cursor location · {coordinateText(cursor.lat,cursor.lng)}</div>
            <div className="mt-3 text-xs uppercase tracking-wide muted">Nearest monitored site · {nearest.distance.toFixed(0)} km away</div>
            <div className="flex flex-wrap justify-between items-center gap-2 mt-1"><h2 className="font-bold text-lg leading-tight">{nearest.point.site.name}</h2>{nearest.point.reading&&<Status s={nearest.point.status}/>}</div>
            <p className="muted text-xs mt-1">This is the station’s reading, not a measurement at the cursor location.</p>
            {!nearest.point.reading?<Empty>No verified reading is available for this station.</Empty>:<>
              {nearest.point.reading.sample&&<div className="mt-2"><SampleTag/></div>}
              <div className="grid grid-cols-2 gap-2 mt-4">{KEYS.map(key=><div key={key} className="rounded-xl p-2.5" style={{background:'var(--card)'}}><div className="muted text-xs">{LIMITS[key].n}</div><b className="text-sm">{nearest.point.reading[key]??'Not tested'} {nearest.point.reading[key]!=null&&LIMITS[key].u}</b></div>)}</div>
              <div className="flex flex-wrap justify-between items-center gap-3 mt-4"><span className="text-sm font-semibold">AquaScore {aquaScore(nearest.point.reading)}/100</span><span className="muted text-xs">Tested {new Date(nearest.point.reading.date).toLocaleDateString()}</span></div>
            </>}
          </>}
          <div className="mt-4 flex flex-wrap gap-3 text-xs"><span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full" style={{background:COLOR.safe}}/>Safe</span><span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full" style={{background:COLOR.warning}}/>Warning</span><span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full" style={{background:COLOR.unsafe}}/>Unsafe</span><span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full" style={{background:statusColor.no_data}}/>No verified reading</span></div>
        </aside>
      </div>
      <div className="mt-5 flex flex-wrap justify-between items-center gap-3"><h2 className="font-bold">Monitored locations</h2><div className="flex flex-wrap gap-2"><button className="btn-o text-sm" onClick={focusWorld}><Globe2 size={15}/>World view</button><button className="btn-o text-sm" onClick={focusSites}><RotateCcw size={15}/>Focus monitored sites</button></div></div>
      {points.length===0?<Empty>No locations with map coordinates are available yet.</Empty>:<div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">{points.map(point=><button type="button" key={point.site.id} className="card hov text-left" style={{padding:14}} onClick={()=>focusPoint(point)}><div className="flex justify-between items-start gap-2"><b className="text-sm">{point.site.name}</b>{point.reading?<Status s={point.status}/>:<span className="muted text-xs">No data</span>}</div><div className="muted text-xs mt-1">{point.site.type}{point.reading?` · AquaScore ${aquaScore(point.reading)}`:''}</div></button>)}</div>}
      <p className="muted text-xs mt-4">Country names and boundaries are shown worldwide. AquaGuard water readings currently come only from the registered monitoring sites listed here; conditions elsewhere are not inferred. Sample readings are illustrative; laboratory testing is required to confirm water safety.</p>
      <Link to="/status" className="inline-flex items-center gap-1 text-sm text-teal-700 mt-3">Open water status <Globe2 size={15}/></Link>
    </div>
  </W>;
}
