import React from "react";
import { createRoot } from "react-dom/client";
import { signup, login, logout } from "./actions/session_actions";
import configureStore from "./store/store";
import Root from "./components/root";
import { fetchUsers } from "./actions/users_actions";
import JavascriptTimeAgo from "javascript-time-ago";
import en from "javascript-time-ago/locale/en";

JavascriptTimeAgo.addDefaultLocale(en);

document.addEventListener("DOMContentLoaded", () => {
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
