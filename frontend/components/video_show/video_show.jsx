import React from "react";
import { Link } from "react-router";
import RightSidebarContainer from "../video_show/right_sidebar_container";
import GreetingContainer from "../greeting/greeting_container";
import CommentFormContainer from "./comment_form_container";
import CommentIndexContainer from "./video_comment_container";
import { deleteVideo } from "../../util/video_api_util";

class VideoShow extends React.Component {
  constructor(props) {
    super(props);

    this.state = { status: "loading", loadedVideoId: null, mediaUrl: "", reactionError: "" };
    this.requestId = 0;
    this.ensureLoggedIn = this.ensureLoggedIn.bind(this);
    this.like = this.like.bind(this);
    this.dislike = this.dislike.bind(this);
  }

  componentDidMount() {
    this.loadVideo();
  }

  componentDidUpdate(prevProps) {
    if (prevProps.videoId !== this.props.videoId) this.loadVideo();
  }

  componentWillUnmount() {
    this.requestId++;
  }

  loadVideo() {
    const requestId = ++this.requestId;
    const videoId = this.props.videoId;
    const isCurrent = () => requestId === this.requestId;
    this.setState({ status: "loading", loadedVideoId: null, mediaUrl: "", reactionError: "" });
    window.scrollTo(0, 0);
    this.props.fetchVideo(videoId, isCurrent).then(action => {
      if (!isCurrent()) return;
      const mediaUrl = action.video[videoId]?.videoUrl;
      if (!mediaUrl) throw new Error("Video response has no media URL");
      // Capture this URL at navigation time. A reaction or background list
      // response may contain another signed URL for the same attachment.
      this.setState({ status: "ready", loadedVideoId: videoId, mediaUrl });
      // Playback never waits on the optional view-count write.
      if (this.props.currentUser && !window.viewtubeReadOnlyDemo) {
        this.props.addView(videoId, isCurrent).catch(() => {});
      }
    }).catch(() => {
      if (isCurrent()) this.setState({ status: "error", loadedVideoId: videoId });
    });
  }

  ensureLoggedIn() {
    if (window.viewtubeReadOnlyDemo) return false;
    if (!this.props.currentUser) {
      this.props.history.push("/signin");
      return false;
    }
    return true;
  }

  async reactToVideo(isDislike) {
    if (this.props.video?.reactionPending || !this.ensureLoggedIn()) return;
    const requestId = this.requestId;
    this.setState({ reactionError: "" });
    try {
      await this.props.addLikeOrDislike({ videoId: this.props.videoId, isDislike });
    } catch (_) {
      if (requestId === this.requestId) this.setState({ reactionError: "Could not save your reaction. Please try again." });
    }
  }

  removeVideo = async () => {
    const { video, currentUser } = this.props;
    if (!currentUser || currentUser.id !== video.creatorId || this.state.deleting ||
        !window.confirm("Delete this video from the public demo?")) return;
    this.setState({ deleting: true, deleteError: "" });
    try {
      await deleteVideo(video.id);
      this.props.history.replace("/");
    } catch (_) {
      this.setState({ deleting: false, deleteError: "Could not delete the video. Please try again." });
    }
  };

  like() { this.reactToVideo(false); }
  dislike() { this.reactToVideo(true); }

  renderVideo(video) {
    return (
      <div className="video-show-item-container">
        <video
          key={video.id}
          width="520"
          height="400"
          controls
          autoPlay
          className="video-big"
        >
          <source src={this.state.mediaUrl} />
          Your browser does not support the video tag.
        </video>
      </div>
    );
  }

  render() {
    const video = this.props.video;
    let thumbsUp;
    let thumbsDown;

    if (this.state.status !== "ready" || this.state.loadedVideoId !== this.props.videoId || !video) {
      return (
        <>
          <GreetingContainer />
          <main className="route-status">
            {this.state.status === "loading" || this.state.loadedVideoId !== this.props.videoId ? <p role="status">Loading video…</p> : <p role="alert">This video could not be loaded.</p>}
            <Link to="/">Back to ViewTube</Link>
          </main>
        </>
      );
    }

    if (video.currentUserDislikes === "true") {
      thumbsDown = window.thumbsDownBlueUrl;
    } else {
      thumbsDown = window.thumbsDownUrl;
    }
    if (video.currentUserDislikes === "false") {
      thumbsUp = window.thumbsUpBlueUrl;
    } else {
      thumbsUp = window.thumbsUpUrl;
    }

    return (
      <>
        <div className="nav">
          <GreetingContainer />
        </div>
        <>
          <section className="show-form">
            <div className="video-show">
              {this.renderVideo(video)}

              <div className="title">
                {video.title}
                <div className="video-show-cont">
                  <span className="left-title-span">
                    <p className="views-show">{this.props.views} views</p>
                    <p className="date">{video.created_at}</p>
                  </span>
                  <span className="like-shares-span">
                    <button type="button" className="single-like-cont" onClick={this.like} aria-label="Like" aria-pressed={video.currentUserDislikes === "false"} disabled={video.reactionPending || window.viewtubeReadOnlyDemo}>
                      <img className="thumbs-gray" src={thumbsUp} alt="" />
                      <span className="like-text">{video.likes}</span>
                    </button>
                    <button type="button" className="single-like-cont" onClick={this.dislike} aria-label="Dislike" aria-pressed={video.currentUserDislikes === "true"} disabled={video.reactionPending || window.viewtubeReadOnlyDemo}>
                      <img className="thumbs-gray" src={thumbsDown} alt="" />
                      <span className="like-text">{video.dislikes}</span>
                    </button>
                  </span>
                </div>
              </div>
              {this.state.reactionError && <p className="form-error" role="alert">{this.state.reactionError}</p>}
              <section className="content">
                <div className="creator-box">
                  <div className="comment-input-icon">
                    <i className="fas fa-user-circle"></i>
                  </div>
                  <div className="creator">
                    {this.props.creator.first_name}{" "}
                    {this.props.creator.last_name}
                  </div>
                </div>
                <div className="description">{video.description}</div>
                {window.viewtubeRestrictedDemo && this.props.currentUser?.id === video.creatorId &&
                  <button className="secondary-button" type="button" disabled={this.state.deleting} onClick={this.removeVideo}>Delete my upload</button>}
                {this.state.deleteError && <p className="form-error" role="alert">{this.state.deleteError}</p>}
              </section>

              {/* Comments section  */}
              <CommentFormContainer key={`form-${video.id}`} videoId={video.id} />

              <CommentIndexContainer key={`index-${video.id}`} videoId={video.id} />
            </div>

            <div className="rightsidebar">
              <RightSidebarContainer />
            </div>
          </section>
        </>
      </>
    );
  }
}

export default VideoShow;
