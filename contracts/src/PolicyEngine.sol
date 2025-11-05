// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IVault} from "./interfaces/IVault.sol";

/// @title PolicyEngine – CFO politikalarına göre idle bakiyeyi kasaya süpürür
/// @notice Basit MVP: Bu sözleşme kurumsal hazinenin "operasyon cüzdanı" gibi davranır.
contract PolicyEngine is Ownable {
    IERC20 public immutable ASSET; // örn mUSDC
    IVault public vault; // hedef kasa

    // politika parametreleri
    uint256 public threshold; // bu miktarın ÜZERİNDE idle varsa süpür
    uint16 public sweepBps; // 0..10000; örn 8000 = %80'ini süpür

    event PolicyUpdated(uint256 threshold, uint16 sweepBps);
    event VaultUpdated(address indexed vault);
    event Swept(uint256 idleBefore, uint256 sweptAssets, uint256 sharesMinted);
    event Recalled(uint256 assets, uint256 sharesBurned);

    constructor(address _asset, address _owner) Ownable(_owner) {
    require(_asset != address(0), "asset=0");
        ASSET = IERC20(_asset);
        // default politika – Day 1: gerekli değil ama güvenli başlangıç
        threshold = 10_000 * 1e6; // 10k mUSDC
        sweepBps = 8000; // %80
    }

    function setVault(address _vault) external onlyOwner {
        require(_vault != address(0), "vault=0");
        // varlık uyumu basit kontrol (MVP)
    require(IVault(_vault).asset() == address(ASSET), "asset mismatch");
        vault = IVault(_vault);
        emit VaultUpdated(_vault);
    }

    function setPolicy(
        uint256 _threshold,
        uint16 _sweepBps
    ) external onlyOwner {
        require(_sweepBps <= 10_000, "bps>10000");
        threshold = _threshold;
        sweepBps = _sweepBps;
        emit PolicyUpdated(_threshold, _sweepBps);
    }

    function idleBalance() public view returns (uint256) {
    return ASSET.balanceOf(address(this));
    }

    /// @notice Politikaya göre idle para > threshold ise kasaya süpürür (herkes çağırabilir – keeper uyumlu)
    function checkAndSweep() external returns (uint256 swept, uint256 shares) {
        uint256 idle = idleBalance();
        if (idle <= threshold) {
            return (0, 0); // eşiğin altı
        }
        swept = (idle * sweepBps) / 10_000;
    ASSET.approve(address(vault), swept);
        shares = vault.deposit(swept);
        emit Swept(idle, swept, shares);
    }

    /// @notice Acil ödeme gibi durumlarda kasadan varlık geri çağırma
    function recall(
        uint256 assets
    ) external onlyOwner returns (uint256 burned) {
        burned = vault.withdraw(assets);
        emit Recalled(assets, burned);
    }

    /// @notice CFO/operasyon bu sözleşmeye mUSDC yatırır (treasury bu sözleşmede durur)
    function fund(uint256 assets) external {
        require(assets > 0, "assets=0");
        require(
            ASSET.transferFrom(msg.sender, address(this), assets),
            "transferFrom fail"
        );
    }
}
