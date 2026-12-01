const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const elements={addEventListener(){},classList:{add(){},remove(){},toggle(){}}};
const c={document:{getElementById:()=>elements},window:{scrollTo(){}},sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},TextEncoder,URL,crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout};
vm.createContext(c);for(const f of ['poster-client.js','app.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c);
const E=c.window.EventPoster,C=c.window.PosterClient;
const copiedPost = [
 '【東京】『ウチの実家 〜みんなの「ただいま」をもう一度〜』',
 '📅11/26〜11/29',
 '昭和と平成の懐かしい物に囲まれ、こたつで漫画を読み、家族役と会話する不思議な帰省体験。原宿に現れる実家で、自分らしい過ごし方を探せる',
 '🏠events.mercari.com/uchinojikka/',
 'twitter原文',
].join('\n');
const copiedUrl = 'https://events.mercari.com/uchinojikka/';

for (const newline of ['\n', '\r\n']) for (const quote of ['『題「内側」』', '「題『内側』」', '“題「内側」”', '"題“内側”"']) {
 test(`standalone heading boundaries ${JSON.stringify([newline, quote])}`, () => {
  for (const region of ['', '【東京】', '【東京】' + newline]) {
   const heading = region + quote;
   const body = [quote + 'を紹介。', quote + ' https://example.org/body', quote + '　続く本文'].join(newline);
   const input = heading + ' \t' + newline + body + newline + '【大阪】『次』';
   const split = E.splitEvents(input).events;
   const events = E.runAnalysis(input).events;
   assert.equal(split.length, 2);
   assert.deepEqual(Array.from(events, e => [e.region, e.title]), Array.from(split, e => [e.region, e.title]));
   assert.equal(events[0].title, quote.slice(1, -1));
   assert.equal(events[0].region, region ? '東京' : '');
   assert.ok(events[0].description.includes(quote + 'を紹介。'));
   assert.ok(events[0].description.includes(quote + '　続く本文'));
   assert.equal(events[1].description, '');
   for (const suffix of ['本文', ' https://example.org/', '　']) assert.equal(E.runAnalysis(heading + suffix).events.length, 0);
  }
  // A quotation alone on a line is indistinguishable from a regionless heading.
  assert.equal(E.runAnalysis('『最初』' + newline + quote).events.length, 2);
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
  const input = cases.map(([heading]) => heading + newline + body).join(newline);
  const expected = cases.map(([, region, title]) => [region, title]);
  assert.deepEqual(Array.from(E.splitEvents(input).events, e => [e.region, e.title]), expected);
  assert.deepEqual(Array.from(E.runAnalysis(input).events, e => [e.region, e.title, e.description]),
   expected.map(([region, title]) => [region, title, body]));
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
 for(const [raw,expected] of [['[公式](example.com/event)','https://example.com/event'],['https://example.com/event','https://example.com/event'],['http://example.com/event','http://example.com/event'],['公式URL：https://example.com/event','https://example.com/event']])assert.equal(E.runAnalysis('【東京】『試験』\n'+raw).events[0].url,expected);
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
  const e=E.runAnalysis('『試験』\n説明\n'+raw).events[0];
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
 const result=E.runAnalysis('前置き\n『地域なし』\n説明に「引用」があります\n> 『引用行』\n本文で【東京】『引用』を紹介\n【大阪】『地域あり』\n説明\n  「次のイベント」\n本文');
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
 for(const quote of ['『題』','「題」','“題”','"題"'])assert.equal(E.runAnalysis(quote+'\n説明').events[0].title,'題');
 assert.equal(E.runAnalysis('説明中の『引用』のみ').events.length,0);
});

test('regional headings separated by LF/CRLF keep the main parser region and preserve P1',()=>{
 for(const gap of ['',' ','\n','\r\n','\n  ']){
  const e=E.runAnalysis('【東京】'+gap+'『試験公演』\nイベント本文').events[0];
  assert.equal(e.region,'東京');assert.equal(e.title,'試験公演');assert.equal(e.description,'イベント本文');assert.match(E.contentFor(e),/開催地域：東京/);
 }
 const events=E.runAnalysis('【東京】\n『試験公演』\n本文中の『引用』と【大阪】「紹介」\n> 『引用行』\n『地域なし公演』\n本文').events;
 assert.equal(events.length,2);assert.equal(events[1].region,'');assert.equal(events[1].title,'地域なし公演');assert.match(events[0].description,/> 『引用行』/);
 assert.equal(E.validateEvent(events[1]).length,0);
});
