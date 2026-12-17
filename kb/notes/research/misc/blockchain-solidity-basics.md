---
title: Blockchain / Solidity basics for misc challenges
category: misc
tags: blockchain ethereum solidity smart contract etherscan transaction input data abi decode storage slot getStorageAt private variable reentrancy tx.origin selfdestruct foundry cast web3.py hardhat bitcoin transaction op_return
sources: https://book.getfoundry.sh/reference/cast/, https://docs.soliditylang.org/en/latest/, https://ethernaut.openzeppelin.com/, https://swcregistry.io/, https://web3py.readthedocs.io/en/stable/
author: researcher
---

# Blockchain / Solidity basics for misc challenges

## "Private" variables are readable
**When you see:** a contract with `bytes32 private password` and a function that needs it.
```bash
cast storage CONTRACT 0 --rpc-url RPC        # slot 0, 1, 2… in declaration order (small types pack together)
cast --to-ascii 0x6869...                     # decode bytes32
```
web3.py: `w3.eth.get_storage_at(addr, 1)`.

## Data hidden in transactions
**When you see:** a tx hash, a wallet address, an explorer link.
- Ethereum: read the tx **input data**; decode with the ABI (`cast 4byte-decode 0x...` or `cast calldata-decode "f(string)" 0x...`). Plain text is often just hex → ASCII.
- Bitcoin: `OP_RETURN` outputs carry up to 80 bytes of data: hex → ASCII.
- Contract creation bytecode can embed strings: `cast code ADDR | xxd -r -p | strings`.

## Classic vulnerable patterns (Ethernaut-style)
- **Reentrancy:** external call before the balance update → attacker contract re-enters `withdraw()` in `receive()`.
- **tx.origin auth:** `require(tx.origin == owner)` → phish the owner through an intermediate contract.
- **Unchecked arithmetic** in Solidity < 0.8: underflow `balance - 1` wraps to a huge number.
- **Weak randomness:** `block.timestamp`/`blockhash` → compute the same value in your contract in the same block.
- **Forced ether:** `selfdestruct(target)` sends ether even without a payable function.

## Tooling
```bash
cast call ADDR "getFlag()(string)" --rpc-url RPC
cast send ADDR "unlock(bytes32)" 0x... --private-key $PK --rpc-url RPC
forge create Attack.sol:Attack --constructor-args ADDR --private-key $PK --rpc-url RPC
```
