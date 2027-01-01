import React from "react";
import VideoSearchIndexItem from "./video_search_index_item";
import SidebarContainer from "../Sidebar/sidebar_container";

class VideoSearchIndex extends React.Component {
  state = { status: "loading", ids: [] };
  requestId = 0;

  query = () => new URLSearchParams(this.props.location.search).get("q") || "";

  componentDidMount() {
    this.load();
    this.props.fetchUsers().catch(() => {});
  }

  componentDidUpdate(prevProps) {
    if (prevProps.location.search !== this.props.location.search) this.load();
  }

  componentWillUnmount() {
    this.requestId++;
  }

  load() {
    const requestId = ++this.requestId;
    this.setState({ status: "loading", ids: [] });
    window.scrollTo(0, 0);
    this.props.fetchVideos({ search: this.query() }).then(({ videos }) => {
      if (requestId === this.requestId) this.setState({ status: "ready", ids: Object.keys(videos) });
    }).catch(() => {
      if (requestId === this.requestId) this.setState({ status: "error" });
    });
  }

  render() {
    const { status, ids } = this.state;
    const query = this.query();
    const videos = ids.map(id => this.props.videos.find(video => String(video.id) === id)).filter(Boolean);
    return (
      <section className="video-index">
        <div className="outer-container-2">
          <div className="side-bar-whole-2">
            <SidebarContainer />
          </div>
          <section className="row-wrapper-search">
            <div className="index-container-search">
              <h1 className="search-splash-top">{`Search Results for "${query}"`}</h1>
              {status === "loading" && <p role="status" className="video-list-status">Searching…</p>}
              {status === "error" && <div role="alert" className="library-empty"><p>Could not load search results.</p><button type="button" className="secondary-button" onClick={() => this.load()}>Try again</button></div>}
              {status === "ready" && (videos.length ? videos.map(video =>
                <VideoSearchIndexItem key={video.id} video={video} user={this.props.users[video.creatorId]} />
              ) : <p className="no-result-message">No videos match "{query}".</p>)}
            </div>
          </section>
        </div>
      </section>
    );
  }
}

export default VideoSearchIndex;
