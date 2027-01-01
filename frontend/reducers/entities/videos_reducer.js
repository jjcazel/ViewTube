import { RECEIVE_VIDEO, RECEIVE_VIDEOS, RECEIVE_SEARCH_VIDEOS } from "../../actions/video_actions";

const videosReducer = (state = {}, action) => {
  switch (action.type) {
    case RECEIVE_VIDEO: {
      const videoId = Object.keys(action.video)[0];
      if (!videoId) return state;
      const video = action.video[videoId];
      return {
        ...state,
        [videoId]: { ...state[videoId], ...video, views: video.views ?? Object.keys(action.views || {}).length },
      };
    }
    case RECEIVE_VIDEOS:
    case RECEIVE_SEARCH_VIDEOS: {
      const newState = { ...state };
      Object.entries(action.videos || {}).forEach(([id, video]) => {
        newState[id] = { ...state[id], ...video };
      });
      return newState;
    }
    default:
      return state;
  }
};

export default videosReducer;
