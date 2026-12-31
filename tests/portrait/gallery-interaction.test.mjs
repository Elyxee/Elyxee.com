import test from 'node:test';
import assert from 'node:assert/strict';
import { artworkFor, coverFor, sceneCoverSources, DUST_ARTWORKS, SPACE_ARTWORKS } from '../../components/portrait/artworks.js';
import { FRAME_ITEMS } from '../../components/portrait/gallery-items.js';
import { createGallerySelection, createGalleryTap } from '../../components/portrait/gallery-interaction.js';
import { createGallerySequence } from '../../components/portrait/gallery-sequence.js';

test('each cover retains its video or website link across repeated frame slots', () => {
  const videos = {
    '50:1716': 'BV1URQ7BFE1e', '50:1715': 'BV191Q7BKE8P',
    '50:1718': 'BV1gfiqYREst', '50:1722': 'BV1atHjeLEM3',
    '47:1691': 'BV1UP2mYBEi8', '47:1694': 'BV1FK42187k7', '47:1697': 'BV116DoYzEz6',
  };
  const expected = Object.fromEntries(Object.entries(videos).map(([id, bv]) =>
    [id, `https://www.bilibili.com/video/${bv}/`]));
  expected.connect4 = 'https://connect4.elyxee.com/';
  expected['ib-biology'] = 'https://www.papermark.com/view/cmvdbn0pw0001jm08isq1g8hc';
  expected['ib-math'] = 'https://www.papermark.com/view/cmvdce32i0003l3072ec6nv05';
  expected['ib-business'] = 'https://www.papermark.com/view/cmvdc0ygy0003i307kqc2dgkv';
  expected['assess-naturalism'] = 'https://www.papermark.com/view/cmyb95gb10007l308aa3f6xl9';
  expected['free-will'] = 'https://www.papermark.com/view/cmyb96skh0012jt08505yb5kh';
  expected['is-naturalism'] = 'https://www.papermark.com/view/cmyb97axm0014jt08il29dex5';
  expected['science-religion'] = 'https://www.papermark.com/view/cmyb98ivl0043jv08z0pvgpyr';
  expected['elyxee-press'] = 'https://apnews.com/press-release/ein-presswire-newsmatics/press-release-dcdac0107e91664c90f18bd3be9d7275';
  assert.deepEqual([...DUST_ARTWORKS,...SPACE_ARTWORKS].map(art => art.id).sort(), Object.keys(expected).sort());
  for (const art of [...DUST_ARTWORKS,...SPACE_ARTWORKS])
    assert.equal(art.url, expected[art.id]);
  for (const scene of [0, 1]) for (let contentIndex=-10; contentIndex<20; contentIndex++) {
    const art = artworkFor({scene,contentIndex});
    assert.equal(art.url, expected[art.id]);
  }
});

test('the same Dust press release uses the supplied landscape or portrait poster for each frame', () => {
  const press = DUST_ARTWORKS.find(art => art.id === 'elyxee-press');
  for (const frame of FRAME_ITEMS.filter(frame => frame.scene === 0)) {
    const wide = frame.size[0] > frame.size[1];
    const file = wide ? 'elyxee-press-wide.webp' : 'elyxee-press.webp';
    assert.equal(coverFor(press, frame).split('/').pop(), file);
  }
});

test('each scene loads exactly the covers used by its frames, once per URL', () => {
  for (const [scene, works] of [DUST_ARTWORKS, SPACE_ARTWORKS].entries()) {
    const expected = new Set();
    for (const frame of FRAME_ITEMS.filter(frame => frame.scene === scene)) {
      for (const work of works) expected.add(coverFor(work, frame));
    }
    assert.deepEqual(sceneCoverSources(scene).sort(), [...expected].sort());
  }
});

test('covers come in shuffled rounds: each once per round, never twice in a row', () => {
  for (const [scene, covers, frameId] of [[0, DUST_ARTWORKS, '24:588'], [1, SPACE_ARTWORKS, '24:592']]) {
    const n = covers.length, at = contentIndex => artworkFor({ scene, contentIndex, frameId });
    for (let round = -3; round < 6; round++) {
      const shown = Array.from({ length: n }, (_, i) => at(round * n + i));
      assert.deepEqual(new Set(shown), new Set(covers), `scene ${scene} round ${round}`);
    }
    for (let i = -3 * n; i < 6 * n; i++) {
      assert.notEqual(at(i), at(i + 1), `scene ${scene}: ${i} repeats`);
      assert.equal(at(i), at(i), 'an entry keeps its cover');
    }
  }
});

test('first click selects, another entry reselects, only the same entry opens', () => {
  const selection=createGallerySelection(), art=SPACE_ARTWORKS[0];
  const first={id:'1:0',scene:1}, repeat={id:'1:5',scene:1};
  assert.equal(selection.activate(first,art),null);
  assert.equal(selection.selected.id,first.id);
  assert.equal(selection.activate(repeat,art),null);
  assert.equal(selection.activate(repeat,art),art.url);
  selection.activate(null,null);
  assert.equal(selection.selected,null);
  assert.equal(selection.activate(repeat,art),null);
  selection.clear();
  assert.equal(selection.selected,null);
});

test('drag, cancelled gesture and a different release target cannot activate a link', () => {
  const tap=createGalleryTap();
  tap.start(1,10,10,'frame'); tap.move(1,30,10); tap.move(1,10,10);
  assert.equal(tap.finish('frame'),false);
  tap.start(1,10,10,'frame'); tap.cancel(); assert.equal(tap.finish('frame'),false);
  tap.start(1,10,10,'frame'); assert.equal(tap.finish('other'),false);
  tap.start(1,10,10,'frame'); tap.move(1,13,12); assert.equal(tap.finish('frame'),true);
  assert.equal(tap.finish('frame'),false);
});

for (const scene of [0,1]) test(`${scene}: paused sequence freezes all entries and resumes without a jump`, () => {
  const sequence=createGallerySequence(scene,[],123);
  const view={width:1536,height:1024,scale:1,originX:0,originY:0};
  sequence.update(2,view);
  sequence.scroll(140); sequence.update(.03,view); sequence.resetScroll();
  const before=structuredClone(sequence.update(0,view));
  for(let i=0;i<100;i++) assert.deepEqual(sequence.update(0,view),before);
  const after=sequence.update(1/60,view);
  for(const item of after) {
    const old=before.find(candidate=>candidate.id===item.id);
    if(old) assert(Math.hypot(item.center[0]-old.center[0],item.center[1]-old.center[1])<1);
  }
});
