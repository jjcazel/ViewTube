import { RECEIVE_COMMENT, DELETE_COMMENT } from "../actions/comment_actions";
import { RECEIVE_VIDEO } from "../actions/video_actions";

const commentsReducer = (state = {}, action) => {
  switch (action.type) {
    case RECEIVE_VIDEO: {
      const videoId = Object.keys(action.video)[0];
      if (!videoId || action.preserveComments) return state;
      // A detail response is authoritative only for this video's comments.
      // Replacing that slice removes comments deleted in another session.
      const comments = Object.fromEntries(Object.entries(state).filter(([, comment]) =>
        String(comment.video_id) !== videoId));
      return { ...comments, ...action.comments };
    }
    case RECEIVE_COMMENT:
      return { ...state, [action.comment.id]: action.comment };
    case DELETE_COMMENT: {
      const comments = { ...state };
      delete comments[action.commentId];
      return comments;
    }
    default:
      return state;
  }
};

export default commentsReducer;
