import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { ethers } from 'ethers';


const RPC = process.env.RPC_URL || 'http://127.0.0.1:8545';
const RELAYER_PK = process.env.RELAYER_PK; // relayer cüzdanı (gaz ödeyen)
const FORWARDER = process.env.FORWARDER; // MinimalForwarder adresi


// Minimal ABI – execute ve getNonce yeterli
const fwdAbi = [
'function getNonce(address from) view returns (uint256)',
'function execute((address from,address to,uint256 value,uint256 gas,uint256 nonce,bytes data) req, bytes signature) payable returns (bool, bytes)'
];


const app = express();
app.use(cors());
app.use(express.json());


const provider = new ethers.JsonRpcProvider(RPC);
const relayer = new ethers.Wallet(RELAYER_PK, provider);
const forwarder = new ethers.Contract(FORWARDER, fwdAbi, relayer);


app.post('/relay', async (req, res) => {
try {
const { request, signature } = req.body; // request: {from,to,value,gas,nonce,data}


// Basit doğrulama: nonce eşleşsin
const onchainNonce = await forwarder.getNonce(request.from);
if (onchainNonce !== BigInt(request.nonce)) {
return res.status(400).json({ error: 'Bad nonce', onchainNonce: onchainNonce.toString() });
}


const gasLimit = BigInt(request.gas) + 100000n; // buffer


const tx = await forwarder.execute(request, signature, { gasLimit });
const rcpt = await tx.wait();
res.json({ txHash: rcpt.hash });
} catch (e) {
console.error(e);
res.status(500).json({ error: e.message });
}
});


const port = process.env.PORT || 8787;
app.listen(port, () => console.log(`Relayer up on :${port}`));