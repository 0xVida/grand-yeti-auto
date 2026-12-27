module frost_city::yeti_coin;

use sui::coin::{Self, Coin, TreasuryCap};

/// One-Time Witness for YetiCoin ($YETI) - Grand Yeti Auto's in-game street cash.
public struct YETI_COIN has drop {}

/// Shared testnet treasury so players can sync earned $YETI cash
/// and burn spent $YETI inside a single save-time PTB.
public struct YetiTreasury has key {
    id: UID,
    cap: TreasuryCap<YETI_COIN>,
}

#[allow(deprecated_usage)]
fun init(witness: YETI_COIN, ctx: &mut TxContext) {
    let (treasury_cap, metadata) = coin::create_currency(
        witness,
        0,
        b"YETI",
        b"YetiCoin",
        b"Grand Yeti Auto street cash on Sui Testnet",
        option::none(),
        ctx,
    );
    transfer::public_freeze_object(metadata);
    transfer::share_object(YetiTreasury {
        id: object::new(ctx),
        cap: treasury_cap,
    });
}

/// Package-internal helper used by starter pack minting.
public(package) fun mint_to(
    treasury: &mut YetiTreasury,
    amount: u64,
    recipient: address,
    ctx: &mut TxContext,
) {
    if (amount == 0) return;
    let minted = coin::mint(&mut treasury.cap, amount, ctx);
    transfer::public_transfer(minted, recipient);
}

/// Mint earned $YETI delta to the player during save-time sync.
public fun sync_mint(
    treasury: &mut YetiTreasury,
    amount: u64,
    ctx: &mut TxContext,
) {
    mint_to(treasury, amount, ctx.sender(), ctx);
}

/// Burn $YETI when spending or reconciling downward balance changes.
public fun burn(treasury: &mut YetiTreasury, coin_to_burn: Coin<YETI_COIN>) {
    coin::burn(&mut treasury.cap, coin_to_burn);
}

public fun total_supply(treasury: &YetiTreasury): u64 {
    coin::total_supply(&treasury.cap)
}

#[test_only]
public fun init_for_testing(ctx: &mut TxContext) {
    init(YETI_COIN {}, ctx);
}
