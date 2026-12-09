// IndexNow (Bing, Yandex, Seznam; Bing feeds ChatGPT search): tells them every URL in the live sitemap changed.
// Run after a deploy that changes content:  node scripts/indexnow.mjs
// Key file: public/518af7f3fbf541bcb16ae9a6a414fd60.txt (must stay deployed). Google doesn't use IndexNow: use Search Console there.
const KEY = "518af7f3fbf541bcb16ae9a6a414fd60";
const host = "rocco.works";
const sm = await (await fetch(`https://${host}/sitemap.xml`)).text();
const urlList = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key: KEY, keyLocation: `https://${host}/${KEY}.txt`, urlList }),
});
console.log(`IndexNow: ${urlList.length} URLs → ${res.status} ${await res.text()}`);
