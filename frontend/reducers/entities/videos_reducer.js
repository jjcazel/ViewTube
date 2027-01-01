import {
  RECEIVE_VIDEO, RECEIVE_VIDEOS, RECEIVE_SEARCH_VIDEOS,
  REACTION_STARTED, RECEIVE_REACTION, REACTION_FINISHED, RECEIVE_VIEW_COUNT,
} from "../../actions/video_actions";
import { RECEIVE_COMMENT, DELETE_COMMENT } from "../../actions/comment_actions";

// Views are additive for an existing video. Do not let a slower list request
// roll the count back after the watch page has recorded a new view.
const viewCount = (previous, next) => Math.max(previous ?? 0, next ?? 0);

const videosReducer = (state = {}, action) => {
  switch (action.type) {
    case RECEIVE_VIDEO: {
      const videoId = Object.keys(action.video)[0];
      if (!videoId) return state;
      const video = action.video[videoId];
      const existing = state[videoId] || {};
      const merged = { ...existing, ...video,
        views: viewCount(existing.views, video.views ?? Object.keys(action.views || {}).length) };
      if (action.preserveReaction) {
        for (const key of ["likes", "dislikes", "currentUserDislikes"]) merged[key] = existing[key];
      }
      if (action.preserveComments) {
        for (const key of ["commentsCount", "comment_ids"]) merged[key] = existing[key];
      }
      return { ...state, [videoId]: merged };
    }
    case RECEIVE_VIDEOS:
    case RECEIVE_SEARCH_VIDEOS: {
      const newState = { ...state };
      Object.entries(action.videos || {}).forEach(([id, video]) => {
        // Index/search payloads are summaries, not authoritative details.
        const summary = {};
        for (const key of ["id", "title", "description", "creatorId", "created_at", "videoUrl"]) {
          if (key in video) summary[key] = video[key];
        }
        newState[id] = { ...state[id], ...summary, views: viewCount(state[id]?.views, video.views) };
      });
      return newState;
    }
    case REACTION_STARTED:
    case REACTION_FINISHED: {
      const video = state[action.videoId];
      return video ? { ...state, [action.videoId]: { ...video,
        reactionPending: action.type === REACTION_STARTED } } : state;
    }
    case RECEIVE_REACTION: {
      const video = state[action.videoId];
      return video ? { ...state, [action.videoId]: { ...video,
        likes: action.likes, dislikes: action.dislikes,
        currentUserDislikes: action.currentUserDislikes,
        reactionRevision: (video.reactionRevision || 0) + 1 } } : state;
    }
    case RECEIVE_VIEW_COUNT: {
      const video = state[action.videoId];
      return video ? { ...state, [action.videoId]: { ...video,
        views: viewCount(video.views, action.views) } } : state;
    }
    case RECEIVE_COMMENT:
    case DELETE_COMMENT: {
      const videoId = action.type === RECEIVE_COMMENT ? action.comment.video_id : action.videoId;
      const video = state[videoId];
      if (!video) return state;
      const next = { ...video, commentRevision: (video.commentRevision || 0) + 1 };
      if (Array.isArray(video.comment_ids)) {
        next.comment_ids = action.type === RECEIVE_COMMENT
          ? [...new Set([...video.comment_ids, action.comment.id])]
          : video.comment_ids.filter(id => String(id) !== String(action.commentId));
        next.commentsCount = next.comment_ids.length;
      }
      return { ...state, [videoId]: next };
    }
    default:
      return state;
  }
};

export default videosReducer;
