'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Clock3, Crown, RotateCcw, Users } from 'lucide-react';
import { useGameStore } from '../../../stores/useGameStore';
import { getGlobalSocket } from '../../../hooks/useSocket';
import { soundManager } from '../../../components/audio/SoundManager';

type Point = { x: number; y: number };
type CarromEffect = { id: string; type: 'hit' | 'pocket'; x: number; y: number };
const pocketPoints = [[90,90],[910,90],[90,910],[910,910]];

export const CarromView: React.FC = () => {
  const { gameState, playerId, room, addToast } = useGameStore();
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{start:Point; current:Point; x:number} | null>(null);
  const [smoothState, setSmoothState] = useState<any>(null);
  const [boardEffects, setBoardEffects] = useState<CarromEffect[]>([]);
  const previousState = useRef<any>(null);
  const targetState = useRef<any>(null);
  const targetReceivedAt = useRef(0);
  const effectCursor = useRef({ roomId: '', collision: 0, pocket: 0 });
  useEffect(() => {
    if (gameState?.gameId !== 'carrom') return;
    previousState.current = targetState.current || gameState;
    targetState.current = gameState;
    targetReceivedAt.current = performance.now();
  }, [gameState]);
  useEffect(() => {
    if (gameState?.gameId !== 'carrom') {
      effectCursor.current = { roomId: '', collision: 0, pocket: 0 };
      setBoardEffects([]);
      return;
    }

    const roomId = gameState.roomId || '';
    const collisionSequence = Number(gameState.collisionSequence) || 0;
    const pocketSequence = Number(gameState.pocketSequence) || 0;
    const cursor = effectCursor.current;
    if (cursor.roomId !== roomId) {
      effectCursor.current = { roomId, collision: collisionSequence, pocket: pocketSequence };
      return;
    }

    const hits = (gameState.collisionEvents || []).filter((event: any) => event.seq > cursor.collision);
    const pockets = (gameState.pocketEvents || []).filter((event: any) => event.seq > cursor.pocket);
    effectCursor.current = { roomId, collision: collisionSequence, pocket: pocketSequence };

    const effects: CarromEffect[] = [];
    hits.slice(-4).forEach((event: any, index: number) => {
      const id = `hit-${event.seq}`;
      effects.push({ id, type: 'hit', x: event.x * 1000, y: event.y * 1000 });
      window.setTimeout(() => soundManager.playCarromCollision(event.strength), index * 24);
    });
    pockets.slice(-4).forEach((event: any, index: number) => {
      const x = event.x * 1000;
      const y = event.y * 1000;
      const pocket = pocketPoints.reduce((nearest, point) =>
        Math.hypot(point[0] - x, point[1] - y) < Math.hypot(nearest[0] - x, nearest[1] - y) ? point : nearest,
      pocketPoints[0]);
      const id = `pocket-${event.seq}`;
      effects.push({ id, type: 'pocket', x: pocket[0], y: pocket[1] });
      window.setTimeout(() => soundManager.playCarromPocket(), index * 70);
    });

    if (effects.length) {
      setBoardEffects(current => [...current, ...effects].slice(-20));
      effects.forEach(effect => window.setTimeout(() => {
        setBoardEffects(current => current.filter(item => item.id !== effect.id));
      }, effect.type === 'hit' ? 480 : 650));
    }
  }, [gameState]);
  useEffect(() => {
    let frame = 0;
    const animate = (now: number) => {
      const from = previousState.current;
      const to = targetState.current;
      if (to) {
        const t = Math.max(0, Math.min(1, (now - targetReceivedAt.current) / 50));
        const fromCoins = new Map((from?.coins || []).map((coin:any)=>[coin.id,coin]));
        const coins = (to.coins || []).map((coin:any)=>{
          const old:any=fromCoins.get(coin.id);
          return old && !old.pocketed && !coin.pocketed ? {...coin,x:old.x+(coin.x-old.x)*t,y:old.y+(coin.y-old.y)*t} : coin;
        });
        const oldStriker=from?.striker, nextStriker=to.striker;
        const striker=oldStriker&&nextStriker&&!oldStriker.pocketed&&!nextStriker.pocketed
          ? {...nextStriker,x:oldStriker.x+(nextStriker.x-oldStriker.x)*t,y:oldStriker.y+(nextStriker.y-oldStriker.y)*t}
          : nextStriker;
        setSmoothState({...to,coins,striker});
      }
      frame=requestAnimationFrame(animate);
    };
    frame=requestAnimationFrame(animate);
    return ()=>cancelAnimationFrame(frame);
  }, []);
  const state = smoothState?.gameId === 'carrom' ? smoothState : gameState?.gameId === 'carrom' ? gameState : null;
  const players = state?.players || [];
  const active = players.find((p:any)=>p.id===playerId);
  const isHost = room?.hostId === playerId;
  const myTurn = state?.currentTurnPlayerId === playerId && !state?.moving && state?.status !== 'finished';
  const localSeat = Math.max(0, players.findIndex((p:any)=>p.id===playerId));
  const side = (state?.currentTurnIndex ?? localSeat) % 4;
  const strikerPoint:Point = {x:(state?.striker?.x??0.5)*1000,y:(state?.striker?.y??0.845)*1000};
  const currentPlayer = players.find((p:any)=>p.id===state?.currentTurnPlayerId);
  const ownerById = useMemo(()=>new Map(players.map((p:any)=>[p.id,p])),[players]);

  useEffect(() => {
    if (state?.status !== 'finished' || !isHost) return;
    const returnTimer = window.setTimeout(() => getGlobalSocket()?.emit?.('game:restart'), 7000);
    return () => window.clearTimeout(returnTimer);
  }, [state?.status, isHost, room?.code]);

  const returnToRoom = () => getGlobalSocket()?.emit?.('game:restart');

  const coords = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const screenX=(e.clientX-rect.left)/rect.width*1000, screenY=(e.clientY-rect.top)/rect.height*1000;
    const angle=-localSeat*Math.PI/2, dx=screenX-500,dy=screenY-500;
    return { x:500+dx*Math.cos(angle)-dy*Math.sin(angle), y:500+dx*Math.sin(angle)+dy*Math.cos(angle) };
  };
  const startDrag = (e:React.PointerEvent<SVGSVGElement>) => {
    if (!myTurn || !svgRef.current) return;
    const p=coords(e), along=(side===0||side===2?p.x:p.y), between=along>=360&&along<=640;
    const baseline=between&&(side===0?p.y>=820&&p.y<=870:side===2?p.y>=130&&p.y<=180:side===1?p.x>=820&&p.x<=870:p.x>=130&&p.x<=180);
    if (!baseline) { addToast('Pilih titik di baseline untuk menempatkan striker.','info'); return; }
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({start:p,current:p,x:side===0||side===2?Math.max(360,Math.min(640,p.x)):Math.max(360,Math.min(640,p.y))});
  };
  const moveDrag = (e:React.PointerEvent<SVGSVGElement>) => { if(drag) setDrag({...drag,current:coords(e)}); };
  const releaseDrag = (e:React.PointerEvent<SVGSVGElement>) => {
    if(!drag) return;
    const end=coords(e), dx=drag.start.x-end.x,dy=drag.start.y-end.y;
    const distance=Math.hypot(dx,dy);
    if(distance>14) {
      const power=Math.max(3,Math.min(100,Math.round((distance/260)*100)));
      const angle=Math.atan2(dy,dx);
      const x=drag.x/1000;
      getGlobalSocket()?.emit?.('game:input',{action:'shoot',shotId:`${playerId}-${Date.now()}`,x,angle,power});
      setDrag(null);
    } else { setDrag(null); }
  };
  const power=drag?Math.min(100,Math.round(Math.hypot(drag.start.x-drag.current.x,drag.start.y-drag.current.y)/260*100)):0;

  if(!state) return <main className="min-h-screen bg-[#101b2c] text-white grid place-items-center p-6"><div className="text-center"><div className="text-5xl mb-4">🟤</div><h1 className="text-2xl font-black">Menyiapkan papan Carrom</h1><p className="text-blue-100/70 mt-2">Menunggu keadaan papan dari server GameHouse…</p></div></main>;

  return <main className="min-h-screen bg-[#101b2c] text-[#f7f1e8] px-3 py-4 sm:px-6 sm:py-7">
    <div className="max-w-7xl mx-auto">
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3"><a href="/" className="rounded-xl p-2 bg-white/10 hover:bg-white/15"><ArrowLeft size={18}/></a><div><p className="text-xs font-black uppercase tracking-[.22em] text-amber-300">GameHouse · Skill Board</p><h1 className="text-2xl sm:text-3xl font-black">Carrom Board <span className="text-sm font-bold text-white/55">{room?.code}</span></h1></div></div>
        <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2 text-sm"><Clock3 size={16} className="text-amber-300"/><span>Giliran <b className="text-amber-200">{currentPlayer?.nickname||'—'}</b></span></div>
      </header>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
        <section className="rounded-[28px] bg-[#1a293b] border border-white/10 p-3 sm:p-5 shadow-2xl">
          <div className="relative mx-auto aspect-square touch-none select-none" style={{width:'min(100%, 760px, max(300px, calc(100dvh - 280px)))'}}>
            <svg ref={svgRef} viewBox="0 0 1000 1000" className="w-full h-full rounded-2xl shadow-[0_20px_70px_rgba(0,0,0,.55)] touch-none" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={releaseDrag} onPointerCancel={()=>setDrag(null)}>
              <defs><linearGradient id="wood" x2="0" y2="1"><stop stopColor="#cb9352"/><stop offset=".5" stopColor="#bd8040"/><stop offset="1" stopColor="#9a6234"/></linearGradient><radialGradient id="play" cx=".35" cy=".25"><stop stopColor="#f8e8c8"/><stop offset="1" stopColor="#e8d2aa"/></radialGradient></defs>
              <g transform={`rotate(${localSeat*90} 500 500)`}>
              <rect x="0" y="0" width="1000" height="1000" rx="38" fill="url(#wood)" stroke="#e3b879" strokeWidth="14"/>
              <rect x="88" y="88" width="824" height="824" rx="22" fill="url(#play)" stroke="#704927" strokeWidth="6"/>
              <rect x="126" y="126" width="748" height="748" rx="16" fill="none" stroke="#a36436" strokeWidth="2"/>
              {pocketPoints.map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="53" fill="#321f18"/><circle cx={x} cy={y} r="42" fill="#100d0b"/></g>)}
              <circle cx="500" cy="500" r="110" fill="none" stroke="#9e5c38" strokeWidth="3"/><circle cx="500" cy="500" r="22" fill="#d6463c" stroke="#fff2dc" strokeWidth="3"/>
              <circle cx="500" cy="500" r="78" fill="none" stroke="#c98b50" strokeWidth="2" strokeDasharray="4 8"/>
              {[0,1,2,3].map((n)=><g key={n} transform={`rotate(${n*90} 500 500)`}><path d="M210 155h145 M790 155h-145" stroke="#9e5c38" strokeWidth="3"/><path d="M210 155l24-14 M210 155l24 14 M790 155l-24-14 M790 155l-24 14" fill="none" stroke="#9e5c38" strokeWidth="2.5"/><rect x="360" y="133" width="280" height="44" rx="22" fill="none" stroke="#9e5c38" strokeWidth="3"/><circle cx="360" cy="155" r="18" fill="none" stroke="#9e5c38" strokeWidth="2.5"/><circle cx="640" cy="155" r="18" fill="none" stroke="#9e5c38" strokeWidth="2.5"/></g>)}
              {state.coins?.filter((c:any)=>!c.pocketed).map((c:any)=>{const owner:any=ownerById.get(c.ownerId);const color=c.ownerId==='queen'?'#d9443d':owner?.color||'#252525';const whitePiece=owner?.color==='#f5f5f2';const x=c.x*1000,y=c.y*1000;return <g key={c.id}><ellipse cx={x} cy={y+6} rx="17" ry="8" fill="#392b1d" fillOpacity=".2"/><circle cx={x} cy={y} r="19" fill={color} stroke={c.ownerId==='queen'?'#ffb4a8':whitePiece?'#b9b9b2':'#e7dec9'} strokeWidth="2.5"/><circle cx={x} cy={y} r="11" fill="none" stroke={c.ownerId==='queen'?'#ffd9cf':whitePiece?'#ffffff':'#ffffff66'} strokeWidth="1.5"/></g>})}
              {boardEffects.map(effect=><g key={effect.id} pointerEvents="none"><circle cx={effect.x} cy={effect.y} r="8" fill="none" stroke={effect.type==='hit'?'#fff1bb':'#8de8d1'} strokeWidth={effect.type==='hit'?3:4} opacity=".9"><animate attributeName="r" from={effect.type==='hit'?8:22} to={effect.type==='hit'?34:66} dur={effect.type==='hit'?'.42s':'.58s'} fill="freeze"/><animate attributeName="opacity" from=".9" to="0" dur={effect.type==='hit'?'.42s':'.58s'} fill="freeze"/></circle>{effect.type==='hit'&&<circle cx={effect.x} cy={effect.y} r="4" fill="#fff8dc"><animate attributeName="opacity" from=".9" to="0" dur=".2s" fill="freeze"/></circle>}</g>)}
              {drag&&Math.hypot(drag.start.x-drag.current.x,drag.start.y-drag.current.y)>8&&<g><line x1={drag.start.x} y1={drag.start.y} x2={drag.start.x+(drag.start.x-drag.current.x)*2.3} y2={drag.start.y+(drag.start.y-drag.current.y)*2.3} stroke="#2f7284" strokeWidth="5" strokeDasharray="10 10"/><circle cx={drag.start.x+(drag.start.x-drag.current.x)*2.3} cy={drag.start.y+(drag.start.y-drag.current.y)*2.3} r="11" fill="#214b5c"/></g>}
              {(()=>{const x=drag?.start.x??strikerPoint.x,y=drag?.start.y??strikerPoint.y;return <g><ellipse cx={x} cy={y+8} rx="26" ry="11" fill="#392b1d" fillOpacity=".24"/><circle cx={x} cy={y} r="29" fill="#f3ead8" stroke="#b77b3d" strokeWidth="5"/><circle cx={x} cy={y} r="19" fill="none" stroke="#d09a57" strokeWidth="2"/><circle cx={x} cy={y} r="5" fill="#aa6535"/></g>})()}
              <rect x="130" y="130" width="740" height="740" fill="transparent" pointerEvents="none"/>
              {myTurn&&(()=>{const zone=side===0?{x:360,y:820,width:280,height:50}:side===2?{x:360,y:130,width:280,height:50}:side===1?{x:820,y:360,width:50,height:280}:{x:130,y:360,width:50,height:280};const labelX=side===0||side===2?500:side===1?808:192;const labelY=side===0?810:side===2?200:500;return <g pointerEvents="none"><rect {...zone} rx="24" fill="#6cae98" fillOpacity=".07" stroke="#568a79" strokeOpacity=".58" strokeWidth="1.75" strokeDasharray="7 8"/><text x={labelX} y={labelY} transform={`rotate(${-localSeat*90} ${labelX} ${labelY})`} textAnchor="middle" fill="#477365" fontSize="14" fontWeight="750" letterSpacing=".6">AREA STRIKER · SENTUH &amp; TARIK</text>{[.38,.44,.5,.56,.62].map((along)=>{const x=side===0||side===2?along*1000:side===1?845:155;const y=side===0?845:side===2?155:along*1000;return <circle key={along} cx={x} cy={y} r="4" fill="#568a79" fillOpacity=".62"/>})}</g>})()}
              </g>
            </svg>
            {state.status==='finished'&&<div className="absolute inset-0 grid place-items-center bg-slate-950/65 rounded-2xl p-4"><div className="rounded-3xl bg-[#132238] border border-amber-300/40 p-7 text-center shadow-2xl"><Crown className="mx-auto text-amber-300 mb-2" size={42}/><h2 className="text-3xl font-black">Papan selesai</h2><p className="text-amber-100 font-bold mt-2">{state.message}</p>{isHost?<><p className="text-white/55 text-xs mt-3">Room akan dibuka kembali otomatis sebentar lagi.</p><button onClick={returnToRoom} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-300 px-5 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-200"><ArrowLeft size={16}/> Kembali ke Room</button></>:<p className="text-white/55 text-xs mt-4">Host akan mengembalikan semua pemain ke room sebentar lagi.</p>}</div></div>}
          </div>
          <div className="mt-4 flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
            <div className="min-w-0"><p className="font-extrabold text-amber-200">{myTurn?'Giliranmu — drag dari garis dasar, tarik ke belakang, lalu lepas.':state.message}</p><p className="text-xs text-white/55 mt-1">Tarik lebih jauh untuk menambah tenaga; bidik tetap manual.</p></div>
            <div className="w-full sm:w-48 shrink-0"><div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-white/60 mb-1"><span>Tenaga</span><span>{power}%</span></div><div className="h-3 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-300 to-rose-500 transition-[width]" style={{width:`${power}%`}}/></div></div>
          </div>
        </section>
        <aside className="space-y-4">
          <div className="rounded-3xl bg-[#1a293b] border border-white/10 p-4"><div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-white/55 mb-3"><Users size={15}/> Pemain & skor</div><div className="space-y-2">{players.map((p:any,i:number)=><div key={p.id} className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${p.id===state.currentTurnPlayerId?'bg-amber-300/10 ring-1 ring-amber-300/45':'bg-white/[.035]'}`}><span className="w-3 h-3 rounded-full ring-2 ring-white/20" style={{background:p.color}}/><div className="min-w-0 flex-1"><p className="font-extrabold truncate">{p.nickname}{p.id===playerId?' (kamu)':''}</p><p className="text-[10px] text-white/45">{state.mode==='carrom-doubles'?`Tim ${p.team===0?'A':'B'}`:`FFA GameHouse · ${['Hitam','Putih','Biru','Hijau','Emas','Ungu'][i]}`}</p></div><div className="text-right"><p className="font-black text-amber-200">{p.score}</p><p className="text-[9px] text-white/45">sisa {p.remaining}</p></div></div>)}</div></div>
          <div className="rounded-3xl bg-[#1a293b] border border-white/10 p-4"><div className="flex items-center gap-2 font-black"><Crown size={17} className="text-rose-300"/> Queen</div><p className="text-sm text-white/65 mt-2">{state.status==='finished'&&state.queen?.covered?'Queen masuk · permainan selesai':state.queen?.pocketed?'Queen masuk terlalu cepat · kembali ke papan':'Queen masih di papan'}</p><p className="text-[11px] text-white/40 mt-1">Habiskan semua bidak warnamu atau timmu terlebih dahulu, lalu masukkan Queen merah untuk menang.</p></div>
          <div className="rounded-3xl bg-[#1a293b] border border-white/10 p-4"><h3 className="font-black mb-2">Cara flick</h3><ol className="space-y-1.5 text-xs leading-relaxed text-white/65"><li>1. Sentuh garis baseline untuk memilih titik striker.</li><li>2. Tarik berlawanan dari arah tembakan.</li><li>3. Lepaskan untuk memberi impuls.</li><li>4. Tembak warna milik tim atau dirimu.</li></ol></div>
          <button onClick={()=>addToast('Sesi ini mengikuti aturan Carrom pada room yang sedang berjalan.','info')} className="w-full rounded-2xl border border-white/10 bg-white/5 py-3 text-xs font-bold text-white/65 hover:bg-white/10 flex items-center justify-center gap-2"><RotateCcw size={14}/> {active?.remaining??0} bidak tersisa</button>
        </aside>
      </div>
    </div>
  </main>;
};
