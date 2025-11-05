// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;


import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IVault} from "./interfaces/IVault.sol";
import {ForwarderAware} from "./meta/ForwarderAware.sol";


/// @title ForwarderAwarePolicyEngine – EIP-2771 (gasless) destekli sürüm
contract ForwarderAwarePolicyEngine is ForwarderAware {
IERC20 public immutable asset;
IVault public vault;


uint256 public threshold;
uint16 public sweepBps;


event PolicyUpdated(uint256 threshold, uint16 sweepBps);
event VaultUpdated(address indexed vault);
event Swept(uint256 idleBefore, uint256 sweptAssets, uint256 sharesMinted);
event Recalled(uint256 assets, uint256 sharesBurned);


constructor(address forwarder, address _asset, address _owner)
ForwarderAware(forwarder)
Ownable(_owner)
{
require(_asset != address(0), "asset=0");
asset = IERC20(_asset);
threshold = 10_000 * 1e6;
sweepBps = 8000;
}


function setVault(address _vault) external onlyOwner {
require(_vault != address(0), "vault=0");
require(IVault(_vault).asset() == address(asset), "asset mismatch");
vault = IVault(_vault);
emit VaultUpdated(_vault);
}


function setPolicy(uint256 _threshold, uint16 _sweepBps) external onlyOwner {
require(_sweepBps <= 10_000, "bps>10000");
threshold = _threshold;
sweepBps = _sweepBps;
emit PolicyUpdated(_threshold, _sweepBps);
}


function idleBalance() public view returns (uint256) {
return asset.balanceOf(address(this));
}


function checkAndSweep() external returns (uint256 swept, uint256 shares) {
uint256 idle = idleBalance();
if (idle <= threshold) return (0, 0);
swept = (idle * sweepBps) / 10_000;
asset.approve(address(vault), swept);
shares = vault.deposit(swept);
emit Swept(idle, swept, shares);
}


function recall(uint256 assets) external onlyOwner returns (uint256 burned) {
burned = vault.withdraw(assets);
emit Recalled(assets, burned);
}


function fund(uint256 assets) external {
require(assets > 0, "assets=0");
require(asset.transferFrom(_msgSender(), address(this), assets), "transferFrom fail");
}
}