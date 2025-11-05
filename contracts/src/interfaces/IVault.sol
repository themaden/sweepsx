// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IVault {
    function asset() external view returns (address);
    function totalAssets() external view returns (uint256);

    function deposit(uint256 assets) external returns (uint256 sharesMinted);
    function withdraw(uint256 assets) external returns (uint256 sharesBurned);
    function balanceOf(address account) external view returns (uint256 shares);
}
