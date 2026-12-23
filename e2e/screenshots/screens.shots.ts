import { autoProfile, pacProfile, pacReturning, rule, standardProfiles } from "../data/profiles";
import { refused, storePage } from "../pages/resources";
import { expectSynced, signInDirectly } from "../pages/sync";
import type { Servers } from "../servers";
import { CONFIG, expect, POPUP, test } from "./fixtures";

/** One profile of each type; "auto" routes to the others. */
function profiles(servers: Servers) {
  const { proxyA, proxyB, socks } = standardProfiles(servers);
  const pac = pacProfile(
    { profileID: "pac", profileName: "PAC script", color: "#c678dd" },
    { data: pacReturning("DIRECT") }
  );
  const auto = autoProfile(
    { profileID: "auto", profileName: "Auto switch", color: "#e5484d" },
    [
      rule("domain", "*.example.com", "proxyA"),
      rule("domain", "cdn.test", "proxyB"),
      rule("url", "http://*/api/*", "socks"),
      rule("cidr", "10.0.0.0/8", "direct"),
    ]
  );
  return [proxyA, proxyB, socks, pac, auto];
}

test.beforeEach(async ({ sw, servers, activate }) => {
  await sw.setProfiles(profiles(servers));
  await activate("auto");
});

test("popup, sidebar and resources of a page with failed requests", async ({
  sw,
  servers,
  page,
  openPopup,
  shot,
}) => {
  await page.goto(
    storePage(servers, "site.test", "/res/page.html", [
      { kind: "css", url: servers.url("cdn.test", "/res/style.css") },
      { kind: "js", url: servers.url("cdn.test", "/res/app.js") },
      { kind: "xhr", url: servers.url("api.test", "/api/data.json") },
      { kind: "img", url: refused(servers, "/res/broken.svg") },
    ])
  );
  const popup = await openPopup(await sw.tabIdOf(page));
  await expect(popup.failedAlert).toBeVisible();
  await shot(popup.page, "popup", POPUP);

  await popup.page.getByTestId("failed-alert-details").click();
  await expect(popup.page.getByTestId("resource-group-refused.test")).toBeVisible();
  await shot(popup.page, "resources", POPUP);

  const sidebar = await sw.openPage("/sidebar");
  await expect(sidebar.getByTestId("popup-profile-auto")).toBeVisible();
  await shot(sidebar, "sidebar", { width: 360, height: 800 });
});

for (const [name, profileID] of [
  ["editor-new", undefined],
  ["editor-proxy", "proxyA"],
  ["editor-pac", "pac"],
  ["editor-auto", "auto"],
] as const) {
  test(name, async ({ openEditor, shot }) => {
    await shot((await openEditor(profileID)).page, name, CONFIG);
  });
}

test("preference", async ({ openConfig, shot }) => {
  const page = await openConfig("/preference");
  await expect(page.getByTestId("sidebar-profile-auto")).toBeVisible();
  await shot(page, "preference", CONFIG);
});

test("preference and True Privacy Proxy, signed in", async ({
  sw,
  servers,
  openConfig,
  shot,
}) => {
  await signInDirectly(sw, servers);
  await expectSynced(sw);
  await sw.eval(() => chrome.storage.local.set({ "proxy.truePrivacy": true }));
  const page = await openConfig("/preference");
  await expect(page.getByTestId("sidebar-trueprivacy")).toBeVisible();
  await shot(page, "preference-signed-in", CONFIG);

  await page.getByTestId("sidebar-trueprivacy").click();
  await expect(page).toHaveURL(/#\/trueprivacy$/);
  await shot(page, "true-privacy", CONFIG);
});
