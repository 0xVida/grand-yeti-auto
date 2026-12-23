// Tips
// One line of advice at a time, on the loading picture and in the pause menu.

const Tips = (() => {
  const mobile = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
  // [text on a computer, text on a phone when it differs]
  const LINES = [
    ['Stranded? Order a cab with YetiRide on your in-game phone and pick any place on the map.'],
    ['You can take penalties at the Snow Pitch. Somebody walking past has to keep goal, so pick a busy moment.'],
    ['Drift Night is on at Glacier Plaza. Drive under the neon gate, sixty seconds, three medals.'],
    ['No money for the cab? You can run. Some drivers give up. Some do not.'],
    ['Block the road and the drivers behind you will shout. Stay there and they go round you, or get out.'],
    ['One star brings officers on foot. The patrol cars come at two.'],
    ['Patrol after you? Drive into Frost Customs and come out in another colour.'],
    ['You can say hi to anybody on the street. Not everybody says it back nicely.'],
    ['Tired? Sit down on a bench. Your health comes back and somebody may sit with you.'],
    ['Slice & Steam fills you up for $25. Eat too much and it shows.'],
    ['Watch the fuel gauge. An empty tank leaves you walking.'],
    ['Snowline Motors sells cars. The ones you buy wait in your garage.'],
    ['Sleep at Lofi\'s House to save the game and get your health back.'],
    ['Hidden ramps pay for every big jump.'],
    ['Some people run when you swing at them. Some hit back. Some have a gun.'],
    ['Touch one half of a couple and the other half comes for you.'],
    ['Take the Ice Cab from your phone to earn money with fares.'],
    ['You can change every key and gamepad button under Controls in the pause menu.', 'You can move the buttons to where your thumbs are: Pause, Controls, Move the buttons.'],
    ['Game running hot or slow? Pick Low graphics in the pause menu.'],
    ['You can climb out of the water onto boats and ramps.', 'You can climb out of the water onto boats and ramps. Look for the Climb button.']
  ];
  let bag = [];
  const next = () => {
    if (!bag.length) bag = LINES.map((_, i) => i).sort(() => Math.random() - 0.5);
    const line = LINES[bag.pop()];
    return (mobile() && line[1]) || line[0];
  };
  const show = (id) => {
    const node = typeof document !== 'undefined' && document.getElementById(id);
    if (!node) return;
    node.lastElementChild.textContent = next();
    node.classList.remove('is-new');
    void node.offsetWidth; // restarts the fade
    node.classList.add('is-new');
  };
  if (typeof document !== 'undefined' && document.body) {
    show('fc-load-tip');
    const turn = setInterval(() => { if (document.body.classList.contains('is-loaded')) clearInterval(turn); else show('fc-load-tip'); }, 5500);
  }
  return { LINES, next, show };
})();
