import React from "react";
import { createRoot } from "react-dom/client";
import { signup, login, logout } from "./actions/session_actions";
import configureStore from "./store/store";
import Root from "./components/root";
import { fetchUsers } from "./actions/users_actions";
import JavascriptTimeAgo from "javascript-time-ago";
import en from "javascript-time-ago/locale/en";

JavascriptTimeAgo.addDefaultLocale(en);

// Old ViewTube links used /#/route. Upgrade only known application paths,
// retaining bookmark queries and the router's existing navigation state.
function normalizeLegacyUrl() {
  const url = new URL(window.location.href);
  const legacy = url.hash.slice(1);
  const route = legacy.split("?")[0];
  if (url.pathname === "/" && /^(\/|\/(?:signin|login|signup|search|upload)|\/videos\/\d+)$/.test(route)) {
    const target = new URL(legacy, url.origin);
    const routeKeys = new Set(target.searchParams.keys());
    for (const [key, value] of url.searchParams) {
      if (!routeKeys.has(key)) target.searchParams.append(key, value);
    }
    window.history.replaceState(window.history.state, "", target.pathname + target.search);
  } else if (!url.search && url.href.split("#")[0].endsWith("?")) {
    // HTML's empty form query can leave a literal question mark. Remove only
    // the empty delimiter, leaving real query strings and anchors alone.
    window.history.replaceState(window.history.state, "", url.pathname + url.hash);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  normalizeLegacyUrl();
  let store;
  if (window.currentUser) {
    const preloadedState = {
      session: { id: window.currentUser.id },
      entities: {
        users: { [window.currentUser.id]: window.currentUser },
      },
    };
    store = configureStore(preloadedState);
    delete window.currentUser;
  } else {
    store = configureStore();
  }

  const root = document.getElementById("root");
  createRoot(root).render(<Root store={store} />);

  if (process.env.NODE_ENV === "development") {
    window.signup = signup;
    window.login = login;
    window.logout = logout;
    window.dispatch = store.dispatch;
    window.getState = store.getState;
    window.fetchUsers = fetchUsers;
  }
});
