#[test_only]
module frost_city::frost_city_tests;

use std::string;
use sui::coin::{Self, Coin};
use sui::test_scenario;
use frost_city::yeti_coin::{Self, YETI_COIN, YetiTreasury};
use frost_city::frost_city::{Self, Vehicle, Outfit, Weapon, MissionBadge};

const ADMIN: address = @0xA11CE;
const PLAYER: address = @0xB0B;

#[test]
fun test_starter_pack_respray_and_wreck_burn() {
    let mut sc = test_scenario::begin(ADMIN);
    {
        yeti_coin::init_for_testing(sc.ctx());
        frost_city::init_for_testing(sc.ctx());
    };

    // Player claims starter pack (Glacier GT + Lofi Jersey + 500 $YETI)
    sc.next_tx(PLAYER);
    {
        let mut treasury = sc.take_shared<YetiTreasury>();
        frost_city::mint_starter_pack(
            &mut treasury,
            string::utf8(b"Glacier GT"),
            string::utf8(b"#0ea5e9"),
            string::utf8(b"jersey"),
            string::utf8(b"#f8fbff"),
            500,
            sc.ctx(),
        );
        test_scenario::return_shared(treasury);
    };

    // Verify starter assets + respray at Spray n Drive
    sc.next_tx(PLAYER);
    {
        let mut car = sc.take_from_sender<Vehicle>();
        assert!(frost_city::vehicle_model(&car) == &string::utf8(b"Glacier GT"));
        assert!(frost_city::vehicle_paint(&car) == &string::utf8(b"#0ea5e9"));
        assert!(frost_city::vehicle_resprays(&car) == 0);
        assert!(frost_city::vehicle_slot(&car) == 3);

        frost_city::respray_vehicle(&mut car, string::utf8(b"#e0408f"));
        assert!(frost_city::vehicle_paint(&car) == &string::utf8(b"#e0408f"));
        assert!(frost_city::vehicle_resprays(&car) == 1);
        sc.return_to_sender(car);

        let outfit = sc.take_from_sender<Outfit>();
        assert!(frost_city::outfit_style(&outfit) == &string::utf8(b"jersey"));
        assert!(frost_city::outfit_fur(&outfit) == &string::utf8(b"#f8fbff"));
        sc.return_to_sender(outfit);

        let cash = sc.take_from_sender<Coin<YETI_COIN>>();
        assert!(coin::value(&cash) == 500);
        sc.return_to_sender(cash);
    };

    // Wrecked car is permanently burned on save
    sc.next_tx(PLAYER);
    {
        let car = sc.take_from_sender<Vehicle>();
        frost_city::burn_vehicle(car);
    };

    sc.next_tx(PLAYER);
    {
        assert!(!sc.has_most_recent_for_sender<Vehicle>());
    };

    sc.end();
}

#[test]
fun test_garage_mint_weapon_outfit_badge_and_yeti_sync() {
    let mut sc = test_scenario::begin(ADMIN);
    {
        yeti_coin::init_for_testing(sc.ctx());
        frost_city::init_for_testing(sc.ctx());
    };

    // Buy/garage a car, buy Cold Steel weapon, mint outfit, mint mission badge, and sync $YETI earnings
    sc.next_tx(PLAYER);
    {
        let mut treasury = sc.take_shared<YetiTreasury>();
        frost_city::mint_vehicle(
            string::utf8(b"Glacier GT-S"),
            string::utf8(b"#c81e1e"),
            string::utf8(b"YETI-99"),
            sc.ctx(),
        );
        frost_city::mint_outfit(
            string::utf8(b"hoodie"),
            string::utf8(b"#9368de"),
            string::utf8(b"cap"),
            sc.ctx(),
        );
        frost_city::mint_weapon(
            string::utf8(b"smg"),
            string::utf8(b"FROST SMG"),
            sc.ctx(),
        );
        frost_city::mint_badge(
            1,
            string::utf8(b"Harbor Heist"),
            3,
            sc.ctx(),
        );
        yeti_coin::sync_mint(&mut treasury, 1250, sc.ctx());
        test_scenario::return_shared(treasury);
    };

    // Update outfit at Drip Lab / Alpine Spa and burn spent $YETI
    sc.next_tx(PLAYER);
    {
        let car = sc.take_from_sender<Vehicle>();
        assert!(frost_city::vehicle_plate(&car) == &string::utf8(b"YETI-99"));
        sc.return_to_sender(car);

        let weapon = sc.take_from_sender<Weapon>();
        assert!(frost_city::weapon_kind(&weapon) == &string::utf8(b"smg"));
        assert!(frost_city::weapon_label(&weapon) == &string::utf8(b"FROST SMG"));
        sc.return_to_sender(weapon);

        let mut outfit = sc.take_from_sender<Outfit>();
        frost_city::update_outfit(
            &mut outfit,
            string::utf8(b"ninja"),
            string::utf8(b"#25385c"),
            string::utf8(b"shades"),
        );
        assert!(frost_city::outfit_style(&outfit) == &string::utf8(b"ninja"));
        assert!(frost_city::outfit_fur(&outfit) == &string::utf8(b"#25385c"));
        assert!(frost_city::outfit_accessory(&outfit) == &string::utf8(b"shades"));
        sc.return_to_sender(outfit);

        let badge = sc.take_from_sender<MissionBadge>();
        assert!(frost_city::badge_mission_id(&badge) == 1);
        assert!(frost_city::badge_wanted_peak(&badge) == 3);
        sc.return_to_sender(badge);

        let mut treasury = sc.take_shared<YetiTreasury>();
        let mut cash = sc.take_from_sender<Coin<YETI_COIN>>();
        let spent = coin::split(&mut cash, 250, sc.ctx());
        yeti_coin::burn(&mut treasury, spent);
        assert!(coin::value(&cash) == 1000);
        assert!(yeti_coin::total_supply(&treasury) == 1000);
        sc.return_to_sender(cash);
        test_scenario::return_shared(treasury);
    };

    sc.end();
}
