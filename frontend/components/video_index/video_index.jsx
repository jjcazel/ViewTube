import React from "react";
import { Link } from "react-router";
import VideoIndexItem from "./video_index_item";
import SidebarContainer from "../Sidebar/sidebar_container";

class VideoIndex extends React.Component {
  state = { status: "loading", ids: [] };

  componentDidMount() {
    this.active = true;
    this.load();
    this.props.fetchUsers().catch(() => {});
  }

  componentWillUnmount() {
    this.active = false;
  }

  load = () => {
    this.setState({ status: "loading" });
    this.props.fetchVideos().then(({ videos }) => {
      if (this.active) this.setState({ status: "ready", ids: Object.keys(videos) });
    }).catch(() => {
      if (this.active) this.setState({ status: "error" });
    });
  };

  render() {
    const { status, ids } = this.state;
    const videos = ids.map(id => this.props.videos.find(video => String(video.id) === id)).filter(Boolean);
    videos.sort((a, b) => (new Date(b.created_at) - new Date(a.created_at)) || Number(b.id) - Number(a.id));
    const title = this.props.currentUser ? "Recommended" : "Trending";
    const sparse = videos.length > 0 && videos.length <= 3;
    const renderVideo = (video, featured = false) => <VideoIndexItem key={video.id} video={video} user={this.props.users[video.creatorId]} featured={featured} />;

    return (
      <div className="video-index-splash">
        <div className="outer-container">
          <SidebarContainer />
          <main className="row-wrapper">
            <h1 className="title-splash">{title}</h1>
            {status === "loading" && <p role="status" className="video-list-status">Loading videos…</p>}
            {status === "error" && <div className="library-empty" role="alert"><p>Could not load videos.</p><button type="button" className="secondary-button" onClick={this.load}>Try again</button></div>}
            {status === "ready" && videos.length === 0 && <div className="library-empty">
              <h2>No videos yet.</h2><p>New uploads will appear here.</p>
              {!window.viewtubeReadOnlyDemo && <Link className="secondary-button" to={this.props.currentUser ? "/upload" : "/signin"}>{this.props.currentUser ? "Upload a video" : "Sign in to upload"}</Link>}
            </div>}
            {status === "ready" && sparse && <section className={`sparse-library ${videos.length === 1 ? "single-video" : ""}`} aria-label="Latest videos">
              <div className="featured-video"><p className="feature-label">Latest upload</p>{renderVideo(videos[0], true)}</div>
              {videos.length > 1 && <div className="more-videos"><h2>More to watch</h2>{videos.slice(1).map(video => renderVideo(video))}</div>}
            </section>}
            {status === "ready" && !sparse && videos.length > 0 && <div className="inner-container">{videos.map(video => renderVideo(video))}</div>}
          </main>
        </div>
      </div>
    );
  }
}

export default VideoIndex;
