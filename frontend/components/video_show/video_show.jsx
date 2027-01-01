import React from "react";
import RightSidebarContainer from "../video_show/right_sidebar_container";
import GreetingContainer from "../greeting/greeting_container";
import CommentFormContainer from "./comment_form_container";
import CommentIndexContainer from "./video_comment_container";

class VideoShow extends React.Component {
  constructor(props) {
    super(props);

    this.state = { status: "loading", reactionPending: false, reactionError: "" };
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
    this.setState({ status: "loading", reactionPending: false, reactionError: "" });
    window.scrollTo(0, 0);
    this.props.fetchVideo(videoId).then(async () => {
      if (requestId !== this.requestId) return;
      if (this.props.currentUser && !window.viewtubeReadOnlyDemo) await this.props.addView(videoId).catch(() => {});
      if (requestId === this.requestId) this.setState({ status: "ready" });
    }).catch(() => {
      if (requestId === this.requestId) this.setState({ status: "error" });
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

  reactToVideo(isDislike) {
    if (this.state.reactionPending || !this.ensureLoggedIn()) return;
    const requestId = this.requestId;
    this.setState({ reactionPending: true, reactionError: "" });
    this.props.addLikeOrDislike({ videoId: this.props.videoId, isDislike })
      .catch(() => {
        if (requestId === this.requestId) this.setState({ reactionError: "Could not save your reaction. Please try again." });
      })
      .finally(() => {
        if (requestId === this.requestId) this.setState({ reactionPending: false });
      });
  }

  like() { this.reactToVideo(false); }
  dislike() { this.reactToVideo(true); }

  renderVideo(video) {
    return (
      <div className="video-show-item-container">
        <video
          key={video.videoUrl}
          width="520"
          height="400"
          controls
          autoPlay
          className="video-big"
        >
          <source src={video.videoUrl} />
          Your browser does not support the video tag.
        </video>
      </div>
    );
  }

  render() {
    const video = this.props.video;
    let thumbsUp;
    let thumbsDown;

    if (this.state.status !== "ready" || !video) {
      return (
        <>
          <GreetingContainer />
          <main className="route-status">
            {this.state.status === "loading" ? <p role="status">Loading video…</p> : <p role="alert">This video could not be loaded.</p>}
            <a href="#/">Back to ViewTube</a>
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
                    <button type="button" className="single-like-cont" onClick={this.like} aria-label="Like" aria-pressed={video.currentUserDislikes === "false"} disabled={this.state.reactionPending || window.viewtubeReadOnlyDemo}>
                      <img className="thumbs-gray" src={thumbsUp} alt="" />
                      <span className="like-text">{video.likes}</span>
                    </button>
                    <button type="button" className="single-like-cont" onClick={this.dislike} aria-label="Dislike" aria-pressed={video.currentUserDislikes === "true"} disabled={this.state.reactionPending || window.viewtubeReadOnlyDemo}>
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
