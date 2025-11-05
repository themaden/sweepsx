// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IVault} from "./interfaces/IVault.sol";

/// @title VaultMock – Basit getiri kasası (APR, saniye bazlı artış)
contract VaultMock is IVault {
    IERC20 public immutable UNDERLYING;

    uint256 public override totalAssets; // Kasadaki toplam varlık (akümüle faiz dahil)
    uint256 public totalShares; // Toplam hisse

    uint256 public aprBps; // Örn: 500 = %5 yıllık
    uint256 public lastAccrual; // Son faiz hesap zamanı (timestamp)

    mapping(address => uint256) public override balanceOf; // kullanıcı hisse bakiyesi

    event Deposit(address indexed from, uint256 assets, uint256 shares);
    event Withdraw(address indexed to, uint256 assets, uint256 shares);
    event Accrued(uint256 newTotalAssets, uint256 deltaSeconds);

    constructor(address _asset, uint256 _aprBps) {
        require(_asset != address(0), "asset=0");
        UNDERLYING = IERC20(_asset);
        aprBps = _aprBps; // örn 500 = %5
        lastAccrual = block.timestamp;
    }

    function asset() external view override returns (address) {
    return address(UNDERLYING);
    }

    function _accrue() internal {
        if (block.timestamp == lastAccrual) return;
        if (totalAssets == 0 || aprBps == 0) {
            lastAccrual = block.timestamp;
            return;
        }
        uint256 dt = block.timestamp - lastAccrual;
        // basitleştirilmiş faiz: totalAssets * apr * dt / (365gün * 10000)
        uint256 interest = (totalAssets * aprBps * dt) / (365 days * 10000);
        totalAssets += interest;
        lastAccrual = block.timestamp;
        emit Accrued(totalAssets, dt);
    }

    function deposit(
        uint256 assets
    ) external override returns (uint256 sharesMinted) {
        require(assets > 0, "assets=0");
        _accrue();

        // hisse fiyatı: totalShares/totalAssets oranına göre
        if (totalShares == 0 || totalAssets == 0) {
            sharesMinted = assets; // 1:1 başlangıç
        } else {
            sharesMinted = (assets * totalShares) / totalAssets;
        }

        totalAssets += assets;
        totalShares += sharesMinted;
        balanceOf[msg.sender] += sharesMinted;

        require(
            UNDERLYING.transferFrom(msg.sender, address(this), assets),
            "transferFrom fail"
        );
        emit Deposit(msg.sender, assets, sharesMinted);
    }

    function withdraw(
        uint256 assets
    ) external override returns (uint256 sharesBurned) {
        require(assets > 0, "assets=0");
        _accrue();
        require(assets <= totalAssets, "insufficient assets");

        // gereken hisse = assets * totalShares / totalAssets
        sharesBurned = (assets * totalShares) / totalAssets;
        require(balanceOf[msg.sender] >= sharesBurned, "insufficient shares");

        balanceOf[msg.sender] -= sharesBurned;
        totalShares -= sharesBurned;
        totalAssets -= assets;

    require(UNDERLYING.transfer(msg.sender, assets), "transfer fail");
        emit Withdraw(msg.sender, assets, sharesBurned);
    }
}
