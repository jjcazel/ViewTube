import * as VideoAPI from "../util/video_api_util";

export const RECEIVE_VIDEO = "RECEIVE_VIDEO";
export const RECEIVE_VIDEOS = "RECEIVE_VIDEOS";
export const RECEIVE_VIDEO_ERRORS = "RECEIVE_VIDEO_ERRORS";
export const RECEIVE_SEARCH_VIDEOS = "RECEIVE_SEARCH_VIDEOS";
export const REACTION_STARTED = "REACTION_STARTED";
export const RECEIVE_REACTION = "RECEIVE_REACTION";
export const REACTION_FINISHED = "REACTION_FINISHED";
export const RECEIVE_VIEW_COUNT = "RECEIVE_VIEW_COUNT";

const receiveVideos = (videos) => ({ type: RECEIVE_VIDEOS, videos: videos || {} });
const receiveVideo = ({ video, comments, views }, preserve = {}) => ({
  type: RECEIVE_VIDEO,
  video: video || {},
  comments: comments || {},
  views: views || {},
  ...preserve,
});
const receiveSearchVideos = (videos) => ({ type: RECEIVE_SEARCH_VIDEOS, videos: videos || {} });

export const addUploadErrors = (errors) => ({ type: RECEIVE_VIDEO_ERRORS, errors });

export const createVideo = (data) => (dispatch) =>
  VideoAPI.createVideo(data).then(payload => dispatch(receiveVideo(payload)));

export const fetchVideos = (search) => (dispatch) =>
  VideoAPI.fetchVideos(search).then(payload =>
    dispatch(search && search.search ? receiveSearchVideos(payload) : receiveVideos(payload))
  );

export const fetchVideo = (id, isCurrent = () => true) => async (dispatch, getState) => {
  const before = getState().entities.videos[id] || {};
  const payload = await VideoAPI.fetchVideo(id);
  const current = getState().entities.videos[id] || {};
  // If a prior mutation completes while this detail GET is in flight, do not
  // replace the newer reaction/comment data with the older snapshot.
  const action = receiveVideo(payload, {
    preserveReaction: before.reactionRevision !== current.reactionRevision,
    preserveComments: before.commentRevision !== current.commentRevision,
  });
  if (isCurrent()) dispatch(action);
  return action;
};

export const addLikeOrDislike = (data) => async (dispatch, getState) => {
  const { videoId } = data;
  // Keep the lock with the video so it survives a quick route change/revisit.
  if (getState().entities.videos[videoId]?.reactionPending) return;
  const actorId = getState().session.id;
  dispatch({ type: REACTION_STARTED, videoId });
  try {
    const payload = await VideoAPI.addLikeOrDislike(data);
    const video = payload.video?.[videoId];
    if (!video) throw new Error("Missing reaction response");
    if (getState().session.id === actorId) {
      dispatch({ type: RECEIVE_REACTION, videoId, likes: video.likes,
        dislikes: video.dislikes, currentUserDislikes: video.currentUserDislikes });
    }
  } finally {
    dispatch({ type: REACTION_FINISHED, videoId });
  }
};

export const addView = (id, isCurrent = () => true) => async (dispatch) => {
  const payload = await VideoAPI.addView(id);
  if (isCurrent()) dispatch({ type: RECEIVE_VIEW_COUNT, videoId: id,
    views: payload.video?.[id]?.views ?? Object.keys(payload.views || {}).length });
};
