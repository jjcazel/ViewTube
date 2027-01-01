import * as VideoAPI from "../util/video_api_util";

export const RECEIVE_VIDEO = "RECEIVE_VIDEO";
export const RECEIVE_VIDEOS = "RECEIVE_VIDEOS";
export const RECEIVE_VIDEO_ERRORS = "RECEIVE_VIDEO_ERRORS";
export const RECEIVE_SEARCH_VIDEOS = "RECEIVE_SEARCH_VIDEOS";

const receiveVideos = (videos) => ({ type: RECEIVE_VIDEOS, videos: videos || {} });
const receiveVideo = ({ video, comments, views }) => ({
  type: RECEIVE_VIDEO,
  video: video || {},
  comments: comments || {},
  views: views || {},
});
const receiveSearchVideos = (videos) => ({ type: RECEIVE_SEARCH_VIDEOS, videos: videos || {} });

export const addUploadErrors = (errors) => ({ type: RECEIVE_VIDEO_ERRORS, errors });

export const createVideo = (data) => (dispatch) =>
  VideoAPI.createVideo(data).then(payload => dispatch(receiveVideo(payload)));

export const fetchVideos = (search) => (dispatch) =>
  VideoAPI.fetchVideos(search).then(payload =>
    dispatch(search && search.search ? receiveSearchVideos(payload) : receiveVideos(payload))
  );

export const fetchVideo = (id) => (dispatch) =>
  VideoAPI.fetchVideo(id).then(payload => dispatch(receiveVideo(payload)));

export const addLikeOrDislike = (data) => (dispatch) =>
  VideoAPI.addLikeOrDislike(data).then(payload => dispatch(receiveVideo(payload)));

export const addView = (id) => (dispatch) =>
  VideoAPI.addView(id).then(payload => dispatch(receiveVideo(payload)));
