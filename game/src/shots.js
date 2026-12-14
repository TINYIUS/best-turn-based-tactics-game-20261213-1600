// Screenshot staging (?shot=cover|nova|captain|victory). Each scene puts the
// real game into a real mid-battle state — same rules, same painter — so the
// screenshots are honest renders of play, composed to read at a glance:
// cover shows move range + forecast + turn order, nova shows a splash
// special mid-blast, captain shows the boss fight with danger tiles, and
// victory shows the campaign's end screen over the field.

export const SHOT_NAMES = ['cover', 'nova', 'captain', 'victory'];

export function stageShot(name, api) {
  const { g } = api;
  if (name === 'cover') {
    api.beginChapter(1);
    api.place('Ser Branna', 7, 3);
    api.place('Wren', 5, 3);
    api.place('Odile', 4, 6);
    api.place('Brother Fen', 4, 3); // standing on the beacon
    api.place('Kael', 5, 6);
    api.place('Ser Vane', 9, 4);
    api.hurt('Ghor the Wall', 17);
    api.hurt('Ser Branna', 21);
    api.hurt('Wren', 15);
    api.hurt('Mirela', 11);
    g.round = 3;
    g.renown = 85;
    api.activate('Wren');
    api.showForecast('Wren', 'Ghor the Wall');
    api.log('Brother Fen claims the banner beacon — the company breathes again.');
    api.log('Ser Branna holds the flank beside Ghor the Wall.');
    api.hover(6, 2); // gold route preview beside the forecast
  } else if (name === 'nova') {
    api.beginChapter(0);
    api.place('Ser Branna', 3, 5);
    api.place('Wren', 2, 2);
    api.place('Odile', 3, 4);
    api.place('Brother Fen', 4, 5);
    api.place('Kael', 2, 6);
    api.place('Ghor', 6, 3);
    api.place('Sootfang', 7, 4);
    api.place('Mirela', 6, 5);
    api.hurt('Ghor', 22);
    api.hurt('Sootfang', 13);
    g.round = 2;
    g.renown = 40;
    api.activate('Odile');
    g.mode = 'special';
    api.hover(6, 4);
    api.blast(6, 4);
    api.floater(6, 3, '-9', '#ffb347');
    api.floater(7, 4, 'BURN', '#ff8a3d');
    api.floater(6, 5, '-6', '#ffb347');
    api.log('Odile calls an Ember Nova across the ford!');
    api.burn('Sootfang'); api.burn('Ghor');
    api.log('Sootfang catches fire. The pinewood will not save them now.');
  } else if (name === 'captain') {
    api.beginChapter(2);
    api.place('Ser Branna', 8, 3);
    api.place('Wren', 4, 4);
    api.place('Odile', 5, 6);
    api.place('Brother Fen', 4, 3);
    api.place('Kael', 9, 4);
    api.place('Ser Vane', 10, 3);
    api.place('Ghor the Wall', 8, 5);
    api.hurt('Capt. Corvath', 24);
    api.hurt('Ser Branna', 18);
    api.hurt('Kael', 14);
    api.hurt('Ghor the Wall', 12);
    g.round = 5;
    g.renown = 210;
    g.beaconClaimed = true;
    api.activate('Ser Branna');
    api.showForecast('Ser Branna', 'Capt. Corvath');
    api.danger(true);
    api.guard('Ser Branna'); api.burn('Ghor the Wall');
    api.log('Captain Corvath rallies the ash host — cut him down.');
    api.log('Kael\'s charge opened the flank. Now, Branna!');
    api.hover(9, 3);
  } else if (name === 'victory') {
    api.beginChapter(2);
    api.place('Ser Branna', 8, 3);
    api.place('Wren', 7, 4);
    api.place('Odile', 4, 5);
    api.place('Brother Fen', 7, 3);
    api.place('Kael', 8, 4);
    api.hurt('Ser Branna', 16);
    api.hurt('Wren', 12);
    api.hurt('Kael', 19);
    api.fellAllEnemies();
    g.round = 7;
    g.renown = 340;
    g.beaconClaimed = true;
    g.chapterStats = { kills: 7, rounds: 7, beacon: true };
    api.activate('Ser Branna');
    g.screen = 'chapterEnd';
    api.log('Captain Corvath falls. The vale breathes again.');
  }
}
