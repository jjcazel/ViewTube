import { connect } from "react-redux";
import { createVideo } from "../../actions/video_actions";
import VideoUpload from "./video_upload";

export default connect(null, dispatch => ({ createVideo: data => dispatch(createVideo(data)) }))(VideoUpload);
