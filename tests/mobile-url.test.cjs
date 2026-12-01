const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const elements={addEventListener(){},classList:{add(){},remove(){},toggle(){}}};
const c={document:{getElementById:()=>elements},window:{scrollTo(){}},sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},TextEncoder,URL,crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout};
vm.createContext(c);for(const f of ['poster-client.js','app.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c);
const E=c.window.EventPoster,C=c.window.PosterClient;
for (const newline of ['\n', '\r\n']) {
 test(`nested CLUB reproduction ${JSON.stringify(newline)}`, () => {
  const body = 'ホストクラブを舞台にした女性限定の参加型イマーシブショー。参加者は「姫」や透明な「壁」として物語の一員となり、キャストと交流しながら物語を楽しむ。';
  const input = ['【東京】『CLUB『ナイトフィーバー』リバイバル』', '🎪開催中 📅11/7〜12/19', '', body, '🌕http://club-night-fever.com'].join(newline);
  const split = E.splitEvents(input).events, events = E.runAnalysis(input).events;
  assert.equal(events.length, 1);
  assert.equal(events[0].region, '東京');
  assert.equal(events[0].title, 'CLUB『ナイトフィーバー』リバイバル');
  assert.equal(events[0].description, ['🎪開催中 📅11/7〜12/19', '', body].join(newline));
  assert.equal(events[0].url, C.normalizeOfficialUrl('http://club-night-fever.com'));
  assert.equal(input.slice(0, split[0].headingLength), '【東京】『CLUB『ナイトフィーバー』リバイバル』');
 });
}
for (const newline of ['\n', '\r\n']) {
 test(`paired quotes nest at multiple depths with existing heading contexts ${JSON.stringify(newline)}`, () => {
  const pairs = [['『','』'], ['「','」'], ['“','”']];
  for (const [open, close] of pairs) for (const [innerOpen, innerClose] of pairs) {
   const title = `外${innerOpen}中${open}深${close}中${innerClose}外`;
   for (const [prefix, suffix, region, body] of [
    ['  【東京】', '同一行本文', '東京', '同一行本文'],
    ['【東京】' + newline + '  ', ' http://example.org/event', '東京', ''],
    ['', newline + '📅1/15〜3/31', '', '📅1/15〜3/31'],
    ['---イベント---' + newline, newline + '日付なし本文', '', '日付なし本文'],
   ]) {
    const input = prefix + open + title + close + suffix + newline + '【大阪】『次』本文';
    const split = E.splitEvents(input).events, events = E.runAnalysis(input).events;
    assert.deepEqual(Array.from(events, e => [e.region, e.title, e.description]), [[region, title, body], ['大阪', '次', '本文']], input);
    assert.equal(split[0].raw.slice(split[0].headingLength).trim(), suffix.trim());
   }
  }
 });
 test(`malformed titles stop at their line and recover the next event ${JSON.stringify(newline)}`, () => {
  for (const bad of ['『未完', '『外『内』', '「外『内」』', '“外「内”」', '『外”', '"未完', '『外"未完』', '『』', '「  」']) {
   for (const region of ['', '【京都】', '【京都】' + newline]) {
    const malformed = region + bad + newline + '本文に閉じ引用符 』」”"';
    const input = ['【東京】『最初』', malformed, '【大阪】『次』本文'].join(newline);
    const events = E.runAnalysis(input).events;
    assert.deepEqual(Array.from(events, e => e.title), ['最初', '次'], input);
    assert.equal(events[0].description, malformed);
    assert.equal(events[1].description, '本文');
    const orphan = E.runAnalysis(malformed + newline + '---イベント---' + newline + '『次』' + newline + '本文');
    assert.deepEqual(Array.from(orphan.events, e => e.title), ['次']);
    assert.equal(orphan.warnings.length, 1);
   }
  }
 });
 test(`body quotations with nesting retain the date and separator rules ${JSON.stringify(newline)}`, () => {
  const body = ['『引用『内側』』', '日付のない説明', '「引用“内側”」を紹介', '> “引用“内側””', '本文で【大阪】『引用』'].join(newline);
  const events = E.runAnalysis(['【東京】『最初』', body, '---イベント---', '『最後『内側』』', '説明'].join(newline)).events;
  assert.deepEqual(Array.from(events, e => e.title), ['最初', '最後『内側』']);
  assert.equal(events[0].description, body);
 });
}
test('ASCII double quotes close at the next quote without nesting or escapes', () => {
 for (const [heading, title, description] of [
  ['"普通"本文', '普通', '本文'],
  ['"外『内』"本文', '外『内』', '本文'],
  ['『外"内"外』本文', '外"内"外', '本文'],
  ['"外"内"外"', '外', '内"外"'],
  ['"外\\"続き', '外\\', '続き'],
  ['"外「片側"本文', '外「片側', '本文'],
 ]) {
  const e = E.runAnalysis('【東京】' + heading).events[0];
  assert.equal(e.title, title); assert.equal(e.description, description);
 }
 assert.equal(E.runAnalysis('"外"内"外"\n1/15〜3/31').events.length, 0);
});
const copiedPost = [
 '【東京】『ウチの実家 〜みんなの「ただいま」をもう一度〜』',
 '📅11/26〜11/29',
 '昭和と平成の懐かしい物に囲まれ、こたつで漫画を読み、家族役と会話する不思議な帰省体験。原宿に現れる実家で、自分らしい過ごし方を探せる',
 '🏠events.mercari.com/uchinojikka/',
 'twitter原文',
].join('\n');
const copiedUrl = 'https://events.mercari.com/uchinojikka/';

for (const newline of ['\n', '\r\n']) for (const quote of ['『題「内側」』', '「題『内側』」', '“題「内側」”', '"題“内側”"']) {
 test(`contextual heading boundaries ${JSON.stringify([newline, quote])}`, () => {
  const date = '📢開催予定 📅1/15〜3/31';
  for (const region of ['', '【東京】', '【東京】' + newline]) {
   const heading = region + quote;
   const body = [quote, '引用の説明', quote + 'を紹介。', quote + '　続く本文'].join(newline);
   const input = heading + ' \t' + newline + date + newline + body + newline + '【大阪】『次』';
   const split = E.splitEvents(input).events, events = E.runAnalysis(input).events;
   assert.equal(events.length, 2);
   assert.deepEqual(Array.from(events, e => [e.region, e.title]), Array.from(split, e => [e.region, e.title]));
   assert.equal(events[0].title, quote.slice(1, -1));
   assert.equal(events[0].region, region ? '東京' : '');
   assert.equal(events[0].description, date + newline + body);
   for (const suffix of ['本文', ' https://example.org/', '　']) assert.equal(E.runAnalysis(heading + suffix).events.length, region ? 1 : 0);
  }
  assert.equal(E.runAnalysis('【東京】『最初』' + newline + quote).events.length, 1);
  const explicit = E.runAnalysis(['---イベント---', quote, '日付なしの本文', '---イベント---', quote, '次の本文'].join(newline));
  assert.equal(explicit.events.length, 2);
  assert.equal(explicit.events[0].description, '日付なしの本文');
  assert.equal(explicit.events[1].description, '次の本文');
  assert.ok(explicit.events.every(e => !e.raw.includes('---イベント---')));
 });
}

for (const newline of ['\n', '\r\n']) {
 test(`a line-leading body quotation stays in the event (${JSON.stringify(newline)})`, () => {
  const title = '若き北斎と忠敬の謎解き大江戸捕物帳 ―世の理（ことわり）を回転させよー';
  const body = '「江戸東京」をテーマに、館内に隠された暗号やパズルを解き明かしながら進む体験型謎解き。公演型では普段入れない地下書庫にも入ることができる。';
  const url = 'https://www.library.metro.tokyo.lg.jp/guide/event/various/7669_20261111.html';
  const input = [`【東京】『${title}』`, '📢開催予定 📅1/15〜3/31', '', body, `🌕${url}`].join(newline);
  assert.equal(E.splitEvents(input).events.length, 1);
  const events = E.runAnalysis(input).events;
  assert.equal(events.length, 1);
  assert.equal(events[0].raw, input);
  assert.equal(events[0].region, '東京');
  assert.equal(events[0].title, title);
  assert.equal(events[0].description, ['📢開催予定 📅1/15〜3/31', '', body].join(newline));
  assert.equal(events[0].url, url);
  assert.deepEqual(Array.from(events[0].candidates), [url]);
 });
}

test('a pasted emoji-prefixed bare URL appears once in the official site section',()=>{
 const e = E.runAnalysis(copiedPost).events[0];
 assert.equal(e.title, 'ウチの実家 〜みんなの「ただいま」をもう一度〜');
 assert.equal(e.region, '東京');
 assert.equal(e.description, copiedPost.split('\n').slice(1).join('\n').replace('🏠events.mercari.com/uchinojikka/', ' '));
 assert.equal(e.url, copiedUrl);
 assert.deepEqual(Array.from(e.candidates), [copiedUrl]);
 assert.doesNotMatch(e.description, /🏠|events\.mercari\.com/);
 for(const line of copiedPost.split('\n').slice(1).filter(line => !line.startsWith('🏠')))assert.ok(e.description.includes(line));
 assert.equal(E.contentFor(e).split(copiedUrl).length - 1, 1);
 assert.equal(E.validateEvent(e).length, 0);
});

for (const [label, newline] of [['LF', '\n'], ['CRLF', '\r\n']]) {
 test(`matching outer quotes preserve titles and event boundaries with ${label}`, () => {
  const body = ['本文に「引用」と “引用” を含む', '> 『引用行』'].join(newline);
  const cases = [
   ['【東京】' + newline + '『外側「内側」』', '東京', '外側「内側」'],
   ['「外側『内側』」', '', '外側『内側』'],
   ['【大阪】“外側「内側」”', '大阪', '外側「内側」'],
   ['"外側“内側”"', '', '外側“内側”'],
  ];
  const input = cases.map(([heading]) => heading + newline + '📅1/15〜3/31' + newline + body).join(newline);
  const expected = cases.map(([, region, title]) => [region, title]);
  assert.deepEqual(Array.from(E.splitEvents(input).events, e => [e.region, e.title]), expected);
  assert.deepEqual(Array.from(E.runAnalysis(input).events, e => [e.region, e.title, e.description]),
   expected.map(([region, title]) => [region, title, '📅1/15〜3/31' + newline + body]));
  assert.equal(E.runAnalysis('『閉じ方が違う」' + newline + body).events.length, 0);
 });
}

test('URL cleanup removes both spellings of the same link within its own event',()=>{
 const input = copiedPost + '\n' + copiedUrl + '\n【大阪】『別のイベント』\n別の説明\n🏠example.org/second/';
 const {events} = E.runAnalysis(input);
 assert.deepEqual(Array.from(events, e => [e.region, e.url]), [
  ['東京', copiedUrl],
  ['大阪', 'https://example.org/second/'],
 ]);
 assert.deepEqual(Array.from(events[0].candidates), [copiedUrl]);
 assert.doesNotMatch(events[0].description, /🏠|events\.mercari\.com|別の説明|example\.org/);
 assert.equal(events[1].description, '別の説明');
});
test('mobile bare URL survives parser, URL field model and posted content',()=>{
 for(const raw of ['example.com/event','realescapegame.jp/event','www.scrapmagazine.com/event']){
 const e=E.runAnalysis('【東京】『試験』\n説明\n'+raw).events[0];assert.equal(e.url,'https://'+raw);assert.ok(E.contentFor(e).includes('https://'+raw));assert.ok(!e.description.includes(raw));assert.equal(E.validateEvent(e).length,0);
 }
});
test('Markdown bare URLs and explicit HTTP(S) keep their intended scheme',()=>{
 for(const [raw,expected] of [['[公式](example.com/event)','https://example.com/event'],['https://example.com/event','https://example.com/event'],['http://example.com/event','http://example.com/event'],['公式URL：https://example.com/event','https://example.com/event']])assert.equal(E.runAnalysis('【東京】『試験』 '+raw).events[0].url,expected);
});
test('front and Worker normalize identically while image allowlist remains exact',async()=>{
 const W=await import('../worker/src/forum-input.mjs'),P=await import('../worker/src/official-image-policy.mjs');
 for(const raw of ['example.com/event','realescapegame.jp/event','https://example.com/event','http://example.com/event','']){
 const p={apiVersion:2,threadName:'試験',content:'本文',tagIds:[],officialUrl:raw,imageUrl:null};assert.equal(C.normalize(p).officialUrl,W.validatePostPayload(p).officialUrl);
 }
 for(const raw of ['javascript:alert(1)','data:text/html,x','//example.com/event','a@example.com/event','127.0.0.1/x','localhost/x','example.com\\x','https://a:b@example.com','https://example.com/\n']){
 const p={apiVersion:2,threadName:'試験',content:'本文',tagIds:[],officialUrl:raw,imageUrl:null};assert.throws(()=>C.normalize(p));assert.throws(()=>W.validatePostPayload(p));
 }
 assert.equal(P.officialPolicy(C.normalize({apiVersion:2,threadName:'x',content:'x',officialUrl:'example.com/event',imageUrl:null}).officialUrl),null);
 assert.ok(P.officialPolicy('https://realescapegame.jp/event'));assert.equal(P.officialPolicy('http://realescapegame.jp/event'),null);assert.equal(P.officialPolicy('https://realescapegame.jp.evil.test/event'),null);
});

test('copied labels and Japanese trailing punctuation yield clean official URLs',()=>{
 for(const prefix of ['公式URL：','公式URL:','公式サイト：','URL：','詳細：','予約：','チケット：',''])for(const suffix of ['。','、','！？','，．','']){
  const raw=prefix+'i-ku-kan.com/department'+suffix;
  const e=E.runAnalysis('『試験』\n1/15〜3/31\n説明\n'+raw).events[0];
  assert.equal(e.url,'https://i-ku-kan.com/department',raw);
  assert.ok(!e.description.includes('i-ku-kan.com'),raw);
 }
 for(const raw of ['https://example.com/event。','http://example.com/event、','[公式](example.com/event)。'])assert.equal(E.extractLinks(raw)[0].url,raw.startsWith('http:')?'http://example.com/event':'https://example.com/event');
 assert.equal(E.extractLinks('公式URL：example.com/event?x=1&y=2#ticket。')[0].url,'https://example.com/event?x=1&y=2#ticket');
 assert.equal(E.extractLinks('公式URL：example.com/event。\n[公式](https://example.com/event)').length,1);
});
test('rejected schemes and email tokens never yield a DNS suffix',()=>{
 for(const raw of ['javascript:example.com/event','data:text/html,example.com/event','ftp://example.com/event','//example.com/event','a@example.com/event','https://a:b@example.com','localhost/x','127.0.0.1/x'])for(const prefix of ['', '公式URL：', '🏠'])assert.equal(E.extractLinks(prefix+raw).length,0,prefix+raw);
 assert.equal(E.extractLinks('https://t.co/abc').length,0);
});
test('optional region preserves titles, body quotations and regional headings',()=>{
 const result=E.runAnalysis('前置き\n『地域なし』\n1/15〜3/31\n説明に「引用」があります\n> 『引用行』\n本文で【東京】『引用』を紹介\n【大阪】『地域あり』\n説明\n  「次のイベント」\n1/15〜3/31\n本文');
 assert.equal(result.events.length,3);
 assert.equal(result.warnings.length,1);
 assert.deepEqual(Array.from(result.events,e=>[e.region,e.title]),[['','地域なし'],['大阪','地域あり'],['','次のイベント']]);
 assert.match(result.events[0].description,/説明に「引用」/);
 assert.match(result.events[0].description,/> 『引用行』/);
 assert.match(result.events[0].description,/本文で【東京】『引用』/);
 assert.ok(!result.events[0].description.startsWith('『地域なし』'));
 assert.ok(!E.contentFor(result.events[0]).includes('開催地域'));
 assert.ok(E.contentFor(result.events[1]).startsWith('📍 **開催地域：大阪**'));
 assert.equal(E.validateEvent(result.events[0]).length,0);
 for(const quote of ['『題』','「題」','“題”','"題"'])assert.equal(E.runAnalysis(quote+'\n1/15〜3/31\n説明').events[0].title,'題');
 assert.equal(E.runAnalysis('説明中の『引用』のみ').events.length,0);
});

test('regional headings separated by LF/CRLF keep the main parser region and preserve P1',()=>{
 for(const gap of ['',' ','\n','\r\n','\n  ']){
  const e=E.runAnalysis('【東京】'+gap+'『試験公演』\nイベント本文').events[0];
  assert.equal(e.region,'東京');assert.equal(e.title,'試験公演');assert.equal(e.description,'イベント本文');assert.match(E.contentFor(e),/開催地域：東京/);
 }
 const events=E.runAnalysis('【東京】\n『試験公演』\n本文中の『引用』と【大阪】「紹介」\n> 『引用行』\n『地域なし公演』\n1/15〜3/31\n本文').events;
 assert.equal(events.length,2);assert.equal(events[1].region,'');assert.equal(events[1].title,'地域なし公演');assert.match(events[0].description,/> 『引用行』/);
 assert.equal(E.validateEvent(events[1]).length,0);
});

for (const newline of ['\n', '\r\n']) {
 test(`regionless date evidence and explicit separator isolation ${JSON.stringify(newline)}`, () => {
  for (const date of ['1/15〜3/31', '📅11/26〜11/29', '開催日：2027年1月15日', '日時:2027/1/15', '明日開幕', '📢開催予定 📅1/15〜3/31']) {
   assert.equal(E.runAnalysis(['『日付あり』', '', date, '説明'].join(newline)).events.length, 1, date);
  }
  for (const body of ['説明に1/15を含む', 'https://example.org/1/15', '13/40', '📅0/0', '【大阪】『別』']) {
   const result = E.runAnalysis(['【東京】『最初』', '「単独引用」', body].join(newline));
   assert.equal(result.events.length, body.startsWith('【') ? 2 : 1, body);
   assert.ok(result.events[0].description.includes('「単独引用」'));
  }
  const result = E.runAnalysis(['【東京】『最初』本文', '---イベント---', '不正な区画', '---イベント---', '『最後』', '日付なし', '---イベント---'].join(newline));
  assert.equal(result.events.length, 2);
  assert.equal(result.events[0].description, '本文');
  assert.equal(result.events[1].title, '最後');
  assert.equal(result.events[1].description, '日付なし');
  assert.equal(result.warnings.length, 1);
  assert.equal(E.runAnalysis(['---イベント---', '『引用』を説明'].join(newline)).events.length, 0);
 });
}

test('regional inline body and explicit regionless URL stay with their own event', () => {
 const result = E.runAnalysis('  【東京】\n  『外「内」』同じ行の説明\n🌕https://example.org/first\n---イベント---\n  “日付なし”\n次の説明\n🏠example.org/second');
 assert.deepEqual(Array.from(result.events, e => [e.region, e.title, e.description, e.url]), [
  ['東京', '外「内」', '同じ行の説明', 'https://example.org/first'],
  ['', '日付なし', '次の説明', 'https://example.org/second'],
 ]);
 for (const e of result.events) assert.doesNotMatch(E.contentFor(e), /---イベント---/);
 // Context is heuristic: a quotation followed by a date can still look like an event.
 assert.equal(E.runAnalysis('【東京】『最初』\n「引用」\n1/15〜3/31').events.length, 2);
});
