import { ethers } from 'ethers';
import { forwarderAbi } from './abi';


export type ForwardRequest = {
from: string;
to: string;
value: number;
gas: number;
nonce: number;
data: string;
};


export async function relayViaForwarder(
provider: ethers.BrowserProvider,
from: string,
to: string,
data: string,
gas = 400000,
) {
const forwarderAddr = process.env.NEXT_PUBLIC_FORWARDER!;
const relayUrl = process.env.NEXT_PUBLIC_RELAY_URL!;


const net = await provider.getNetwork();
const chainId = Number(net.chainId);


const fwd = new ethers.Contract(forwarderAddr, forwarderAbi, provider);
const nonceBn: bigint = await fwd.getNonce(from);


const request: ForwardRequest = {
from,
to,
value: 0,
gas,
nonce: Number(nonceBn),
data,
};


const domain = {
name: 'MinimalForwarder',
version: '0.0.1',
chainId,
verifyingContract: forwarderAddr,
} as const;


const types = {
ForwardRequest: [
{ name: 'from', type: 'address' },
{ name: 'to', type: 'address' },
{ name: 'value', type: 'uint256' },
{ name: 'gas', type: 'uint256' },
{ name: 'nonce', type: 'uint256' },
{ name: 'data', type: 'bytes' },
],
} as const;


const signer = await provider.getSigner();

const signature: string = await (signer as any).signTypedData(domain, types, request);


const resp = await fetch(relayUrl, {
method: 'POST',
headers: { 'content-type': 'application/json' },
body: JSON.stringify({ request, signature }),
});
if (!resp.ok) throw new Error(await resp.text());
return resp.json();
}