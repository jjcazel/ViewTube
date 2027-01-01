import { RECEIVE_CURRENT_USER, LOGOUT_CURRENT_USER } from "../../actions/session_actions";
import { RECEIVE_USER, RECEIVE_USERS } from "../../actions/users_actions";

export default (state = {}, action) => {
  switch (action.type) {
    case RECEIVE_CURRENT_USER:
      return { ...state, [action.user.id]: action.user };
    case RECEIVE_USER:
      return { ...state, [action.user.id]: { ...state[action.user.id], ...action.user } };
    case RECEIVE_USERS: {
      const newState = { ...state };
      Object.entries(action.users || {}).forEach(([id, user]) => {
        newState[id] = { ...state[id], ...user };
      });
      return newState;
    }
    case LOGOUT_CURRENT_USER:
      // Keep only data available to anonymous viewers.
      return Object.fromEntries(Object.entries(state).map(([id, { email, image_url, ...publicUser }]) => [id, publicUser]));
    default:
      return state;
  }
};
