import { connect } from "react-redux";
import VideoShow from "./video_show";

import {
  fetchVideo,
  addLikeOrDislike,
  addView,
} from "../../actions/video_actions";
import { fetchUser } from "../../actions/users_actions";

const msp = (state, ownProps) => {
  const videoId = ownProps.match.params.videoId;
  const video = state.entities.videos[ownProps.match.params.videoId];
  let creator =
    !video || !state.entities.users[video.creatorId]
      ? { first_name: "", last_name: "" }
      : state.entities.users[video.creatorId];
  const currentUser = state.entities.users[state.session.id];
  const views = video ? video.views : 0;

  return { videoId, video, creator, currentUser, views };
};

const mdp = (dispatch) => ({
  fetchVideo: (video, isCurrent) => dispatch(fetchVideo(video, isCurrent)),
  fetchUser: (id) => dispatch(fetchUser(id)),
  addLikeOrDislike: (data) => dispatch(addLikeOrDislike(data)),
  addView: (id, isCurrent) => dispatch(addView(id, isCurrent)),
});

export default connect(msp, mdp)(VideoShow);
