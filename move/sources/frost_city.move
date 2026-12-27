#[allow(lint(self_transfer))]
module frost_city::frost_city;

use std::string::{Self, String};
use sui::package;
use frost_city::yeti_coin::{Self, YetiTreasury};

/// One-Time Witness for package publisher & Sui Display registration.
public struct FROST_CITY has drop {}

/// Mutable on-chain Vehicle NFT owned by the player.
/// Resprayed in-place at Spray n Drive; burned permanently if wrecked and saved.
public struct Vehicle has key, store {
    id: UID,
    model: String,
    paint_hex: String,
    resprays: u64,
    garage_slot: u8,
    plate: String,
}

/// Mutable on-chain Outfit NFT representing Lofi's street drip from Drip Lab / Wardrobe.
public struct Outfit has key, store {
    id: UID,
    style: String,
    fur_hex: String,
    accessory: String,
}

/// On-chain Cold Steel Weapon NFT synced when bought and saved.
public struct Weapon has key, store {
    id: UID,
    kind: String,
    label: String,
}

/// Permanent on-chain proof of a completed Frost City story mission.
public struct MissionBadge has key, store {
    id: UID,
    mission_id: u8,
    title: String,
    wanted_peak: u8,
}

fun init(otw: FROST_CITY, ctx: &mut TxContext) {
    // Claim and keep Publisher so Display V2 templates can be registered post-publish
    // via Sui's DisplayRegistry without using retired Display V1.
    package::claim_and_keep(otw, ctx);
}

// Starter pack

/// Mints starter car + starter outfit + starter $YETI in one atomic call.
public fun mint_starter_pack(
    treasury: &mut YetiTreasury,
    model: String,
    paint_hex: String,
    outfit_style: String,
    fur_hex: String,
    starter_yeti: u64,
    ctx: &mut TxContext,
) {
    let sender = ctx.sender();
    let starter_car = Vehicle {
        id: object::new(ctx),
        model,
        paint_hex,
        resprays: 0,
        garage_slot: 3,
        plate: string::utf8(b"LOFI-01"),
    };
    let starter_outfit = Outfit {
        id: object::new(ctx),
        style: outfit_style,
        fur_hex,
        accessory: string::utf8(b"chain"),
    };
    transfer::public_transfer(starter_car, sender);
    transfer::public_transfer(starter_outfit, sender);
    yeti_coin::mint_to(treasury, starter_yeti, sender, ctx);
}

// Vehicles

/// Mints a newly bought or hijacked-and-garaged car when saving.
public fun mint_vehicle(
    model: String,
    paint_hex: String,
    plate: String,
    ctx: &mut TxContext,
) {
    let car = Vehicle {
        id: object::new(ctx),
        model,
        paint_hex,
        resprays: 0,
        garage_slot: 0,
        plate,
    };
    transfer::public_transfer(car, ctx.sender());
}

/// Mints a vehicle assigned to a specific Lofi's House garage bay (0..3).
public fun mint_vehicle_in_slot(
    model: String,
    paint_hex: String,
    garage_slot: u8,
    plate: String,
    ctx: &mut TxContext,
) {
    let car = Vehicle {
        id: object::new(ctx),
        model,
        paint_hex,
        resprays: 0,
        garage_slot,
        plate,
    };
    transfer::public_transfer(car, ctx.sender());
}

/// Mutates an owned Vehicle NFT in-place after a Spray n Drive respray.
public fun respray_vehicle(car: &mut Vehicle, new_paint_hex: String) {
    car.paint_hex = new_paint_hex;
    car.resprays = car.resprays + 1;
}

/// Permanently burns a wrecked/exploded Vehicle NFT when the player saves.
public fun burn_vehicle(car: Vehicle) {
    let Vehicle { id, model: _, paint_hex: _, resprays: _, garage_slot: _, plate: _ } = car;
    object::delete(id);
}

// Outfits

public fun mint_outfit(
    style: String,
    fur_hex: String,
    accessory: String,
    ctx: &mut TxContext,
) {
    let outfit = Outfit {
        id: object::new(ctx),
        style,
        fur_hex,
        accessory,
    };
    transfer::public_transfer(outfit, ctx.sender());
}

public fun update_outfit(
    outfit: &mut Outfit,
    style: String,
    fur_hex: String,
    accessory: String,
) {
    outfit.style = style;
    outfit.fur_hex = fur_hex;
    outfit.accessory = accessory;
}

public fun burn_outfit(outfit: Outfit) {
    let Outfit { id, style: _, fur_hex: _, accessory: _ } = outfit;
    object::delete(id);
}

// Weapons

public fun mint_weapon(
    kind: String,
    label: String,
    ctx: &mut TxContext,
) {
    let weapon = Weapon {
        id: object::new(ctx),
        kind,
        label,
    };
    transfer::public_transfer(weapon, ctx.sender());
}

public fun burn_weapon(weapon: Weapon) {
    let Weapon { id, kind: _, label: _ } = weapon;
    object::delete(id);
}

// Mission badges

public fun mint_badge(
    mission_id: u8,
    title: String,
    wanted_peak: u8,
    ctx: &mut TxContext,
) {
    let badge = MissionBadge {
        id: object::new(ctx),
        mission_id,
        title,
        wanted_peak,
    };
    transfer::public_transfer(badge, ctx.sender());
}

// View helpers

public fun vehicle_model(car: &Vehicle): &String { &car.model }
public fun vehicle_paint(car: &Vehicle): &String { &car.paint_hex }
public fun vehicle_resprays(car: &Vehicle): u64 { car.resprays }
public fun vehicle_slot(car: &Vehicle): u8 { car.garage_slot }
public fun vehicle_plate(car: &Vehicle): &String { &car.plate }

public fun outfit_style(outfit: &Outfit): &String { &outfit.style }
public fun outfit_fur(outfit: &Outfit): &String { &outfit.fur_hex }
public fun outfit_accessory(outfit: &Outfit): &String { &outfit.accessory }

public fun weapon_kind(weapon: &Weapon): &String { &weapon.kind }
public fun weapon_label(weapon: &Weapon): &String { &weapon.label }

public fun badge_mission_id(badge: &MissionBadge): u8 { badge.mission_id }
public fun badge_title(badge: &MissionBadge): &String { &badge.title }
public fun badge_wanted_peak(badge: &MissionBadge): u8 { badge.wanted_peak }

#[test_only]
public fun init_for_testing(ctx: &mut TxContext) {
    init(FROST_CITY {}, ctx);
}
