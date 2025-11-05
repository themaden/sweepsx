'use client';
import { useEffect, useMemo, useState } from 'react';
import { ethers } from 'ethers';
import { engineAbi } from '../../lib/abi';
import { relayViaForwarder } from '../../lib/forwarder';


declare global {
  interface Window { ethereum?: any }
}


export default function Page() {
  const [addr, setAddr] = useState<string>('');
  const [rpcOk, setRpcOk] = useState<boolean>(false);
  const [threshold, setThreshold] = useState<string>('30000'); // mUSDC
  const [sweepBps, setSweepBps] = useState<number>(9000);
  const [idle, setIdle] = useState<string>('0');
  const [busy, setBusy] = useState<string>('');
  const [hash, setHash] = useState<string>('');


  const engine = process.env.NEXT_PUBLIC_ENGINE!;
  const provider = useMemo(() => {
    if (typeof window !== "undefined" && window.ethereum) {
      return new ethers.BrowserProvider(window.ethereum);
    }
    return undefined;
  }, []);
  const rpcUrl = process.env.NEXT_PUBLIC_RPC;


  useEffect(() => {
    (async () => {
      try {
        if (!window.ethereum) return;
        const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
        setAddr(accounts?.[0] ?? '');
        setRpcOk(true);
      } catch (e) { setRpcOk(false); }
    })();
  }, []);


  const readIdle = async () => {
    setBusy('Reading idle balance...');
    if (!provider) {
      alert('Ethereum provider not found. Please connect your wallet.');
      setBusy('');
      return;
    }
    try {
      const c = new ethers.Contract(engine, engineAbi, await provider.getSigner());
      const v: bigint = await c.idleBalance();
      // mUSDC 6 ondalık
      setIdle((Number(v) / 1_000_000).toLocaleString());
    } finally { setBusy(''); }
  };


  const updatePolicyGasless = async () => {
    setBusy('Signing EIP‑712 & relaying...'); setHash('');
    if (!provider) {
      alert('Ethereum provider not found. Please connect your wallet.');
      setBusy('');
      return;
    }
    try {
      const iface = new ethers.Interface(engineAbi);
      const data = iface.encodeFunctionData('setPolicy', [
        BigInt(Number(threshold) * 1_000_000),
        sweepBps,
      ]);
      const out = await relayViaForwarder(provider, addr, engine, data, 400000);
      setHash(out.txHash ?? JSON.stringify(out));
    } catch (e: any) {
      alert(e.message || String(e));
    } finally { setBusy(''); }
  };


  const checkAndSweepGasless = async () => {
    setBusy('Relaying checkAndSweep...'); setHash('');
    if (!provider) {
      alert('Ethereum provider not found. Please connect your wallet.');
      setBusy('');
      return;
    }
    try {
      const iface = new ethers.Interface(engineAbi);
      const data = iface.encodeFunctionData('checkAndSweep', []);
      const out = await relayViaForwarder(provider, addr, engine, data, 450000);
      setHash(out.txHash ?? JSON.stringify(out));
    } catch (e: any) { alert(e.message || String(e)); }
    finally { setBusy(''); }
  };


  const recallGasless = async () => {
    const amt = prompt('Recall amount (mUSDC):', '10000');
    if (!amt) return;
    setBusy('Relaying recall...'); setHash('');
    if (!provider) {
      alert('Ethereum provider not found. Please connect your wallet.');
      setBusy('');
      return;
    }
    try {
      const iface = new ethers.Interface(engineAbi);
      const data = iface.encodeFunctionData('recall', [BigInt(Number(amt) * 1_000_000)]);
      const out = await relayViaForwarder(provider, addr, engine, data, 400000);
      setHash(out.txHash ?? JSON.stringify(out));
    } catch (e: any) { alert(e.message || String(e)); }
    finally { setBusy(''); }
  };


  return (
    <main className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">SweepX – CFO Panel (Gasless)</h1>
        <div className="text-sm opacity-80">
          {addr ? <span>Connected: {addr.slice(0, 6)}…{addr.slice(-4)}</span> : 'Connect wallet in MetaMask'}
        </div>
      </header>


      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-neutral-800 p-4">
          <div className="text-sm opacity-70">Idle Balance</div>
          <div className="text-3xl font-bold">{idle} mUSDC</div>
          <button onClick={readIdle} className="mt-3 rounded-xl px-4 py-2 border border-neutral-700 hover:bg-neutral-800">Refresh</button>
        </div>


        <div className="rounded-2xl border border-neutral-800 p-4">
          <div className="text-sm opacity-70">Threshold (mUSDC)</div>
          <input value={threshold} onChange={(e) => setThreshold(e.target.value)} className="mt-2 w-full rounded-lg bg-neutral-900 p-2 border border-neutral-700" />
          <div className="mt-3 text-sm opacity-70">Sweep % (bps)</div>
          <input type="range" min={1000} max={10000} step={100} value={sweepBps} onChange={(e) => setSweepBps(Number(e.target.value))} className="w-full" />
          <div className="text-sm">{(sweepBps / 100).toFixed(2)}%</div>
          <button onClick={updatePolicyGasless} className="mt-3 rounded-xl px-4 py-2 border border-neutral-700 hover:bg-neutral-800 w-full">Update Policy (Gasless)</button>
        </div>


        <div className="rounded-2xl border border-neutral-800 p-4">
          <div className="text-sm opacity-70">Actions</div>
          <div className="mt-2 grid gap-2">
            <button onClick={checkAndSweepGasless} className="rounded-xl px-4 py-2 border border-neutral-700 hover:bg-neutral-800 w-full">Check & Sweep (Gasless)</button>
            <button onClick={recallGasless} className="rounded-xl px-4 py-2 border border-neutral-700 hover:bg-neutral-800 w-full">Recall Now (Gasless)</button>
          </div>
        </div>
      </section>


      {busy && <div className="text-sm opacity-80">{busy}</div>}
      {hash && (
        <div className="text-sm">
          Relayed tx: <span className="underline">{hash}</span>
        </div>
      )}


      <footer className="pt-6 text-xs opacity-60">
        RPC: {rpcUrl} · Engine: {process.env.NEXT_PUBLIC_ENGINE} · Fwd: {process.env.NEXT_PUBLIC_FORWARDER}
      </footer>
    </main>
  );
}