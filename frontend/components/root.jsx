import React from "react";
import { Provider } from "react-redux";
import { BrowserRouter } from "react-router";
import App from "./app";

const Root = ({ store }) => (
  <Provider store={store}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </Provider>
);

export default Root;
