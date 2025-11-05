// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {MockUSDC} from "../src/MockUSDC.sol";
import {VaultMock} from "../src/VaultMock.sol";
import {PolicyEngine} from "../src/PolicyEngine.sol";

contract Deploy is Script {
    address public owner;

    function setUp() public {
        owner = vm.envAddress("OWNER"); // .env'de OWNER tanımlayın (yoksa anvil account[0])
    }

    function run() external {
        vm.startBroadcast();

        // 1) mUSDC
        MockUSDC usdc = new MockUSDC();

        // 2) VaultMock (APR %5 = 500 bps)
        VaultMock vault = new VaultMock(address(usdc), 500);

        // 3) PolicyEngine
        PolicyEngine engine = new PolicyEngine(address(usdc), owner);
        engine.setVault(address(vault));

        // 4) Demo için owner'a ve engine'e mUSDC bas
        usdc.mint(owner, 1_000_000 * 1e6); // 1m mUSDC
        usdc.mint(address(engine), 50_000 * 1e6); // engine'e başlangıç bakiyesi (idle)

        console2.log("MockUSDC:", address(usdc));
        console2.log("VaultMock:", address(vault));
        console2.log("PolicyEngine:", address(engine));

        vm.stopBroadcast();
    }
}
