export const forwarderAbi = [
'function getNonce(address from) view returns (uint256)'
];


export const engineAbi = [
'function setPolicy(uint256,uint16)',
'function checkAndSweep() returns (uint256,uint256)',
'function recall(uint256) returns (uint256)',
'function idleBalance() view returns (uint256)'
];