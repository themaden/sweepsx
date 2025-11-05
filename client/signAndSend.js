import 'dotenv/config';
import { ethers } from 'ethers';


const RPC = process.env.RPC_URL || 'http://127.0.0.1:8545';
const ENGINE = process.env.ENGINE; // ForwarderAwarePolicyEngine adresi
const FORWARDER = process.env.FORWARDER; // MinimalForwarder adresi
const CFO_PK = process.env.CFO_PK; // CFO imzacısı (gas ödemez)
const RELAY_URL = process.env.RELAY_URL || 'http://127.0.0.1:8787/relay';


// ABIs
const engineAbi = [
'function setPolicy(uint256,uint16)',
'function idleBalance() view returns (uint256)'
];
const fwdAbi = [
'function getNonce(address from) view returns (uint256)'
];


const provider = new ethers.JsonRpcProvider(RPC);
const cfo = new ethers.Wallet(CFO_PK, provider);
const engine = new ethers.Contract(ENGINE, engineAbi, provider);
const forwarder = new ethers.Contract(FORWARDER, fwdAbi, provider);


async function main() {
// 1) Çağrı verisi (onlyOwner fonksiyonunu seçiyoruz → setPolicy)
const threshold = 30_000n * 1_000_000n; // 30k mUSDC
const sweepBps = 9000; // %90
const data = engine.interface.encodeFunctionData('setPolicy', [threshold, sweepBps]);


// 2) Nonce
const nonce = await forwarder.getNonce(cfo.address);


// 3) ForwardRequest
const request = {
from: cfo.address,
to: ENGINE,
value: 0,
gas: 400000,
nonce: Number(nonce),
data
};


// 4) EIP-712 alanları (OZ MinimalForwarder sabitleri)
const network = await provider.getNetwork();
const domain = {
name: 'MinimalForwarder',
version: '0.0.1',
chainId: Number(network.chainId),
verifyingContract: FORWARDER
};
const types = {
ForwardRequest: [
{ name: 'from', type: 'address' },
{ name: 'to', type: 'address' },
{ name: 'value', type: 'uint256' },
{ name: 'gas', type: 'uint256' },
{ name: 'nonce', type: 'uint256' },
{ name: 'data', type: 'bytes' }
]
};


const signature = await cfo.signTypedData(domain, types, request);


// 5) Relayer'a gönder
const resp = await fetch(RELAY_URL, {
method: 'POST',
headers: { 'content-type': 'application/json' },
body: JSON.stringify({ request, signature })
});
const body = await resp.json();
console.log('Relayed tx:', body);
}


main().catch(console.error);