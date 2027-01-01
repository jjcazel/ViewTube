import React from "react";
import { Link } from "react-router";
import DropdownContainer from "./dropdown_container";
import SidebarContainer from "../Sidebar/sidebar_container";

const SearchIcon = () => (
  <svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="10" cy="10" r="7" /><line x1="14" y1="14" x2="20" y2="20" />
  </svg>
);

class Greeting extends React.Component {
  state = { search: new URLSearchParams(this.props.location.search).get("q") || "", menuOpen: false };

  componentDidUpdate(prevProps) {
    if (prevProps.location.pathname !== this.props.location.pathname || prevProps.location.search !== this.props.location.search) {
      this.setState({ search: new URLSearchParams(this.props.location.search).get("q") || "", menuOpen: false });
    }
  }

  search = (e) => {
    e.preventDefault();
    const query = this.state.search.trim();
    this.props.history.push(query ? "/search?" + new URLSearchParams({ q: query }) : "/");
  };

  render() {
    const { currentUser } = this.props;
    return (
      <header className="navbar-container">
        <section className="nav-left">
          <button className="icon-button" type="button" aria-label="Navigation" aria-expanded={this.state.menuOpen} onClick={() => this.setState(state => ({ menuOpen: !state.menuOpen }))}>
            <svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 30 30">
              <path fill="currentColor" d="M4 8h22v2H4zm0 7h22v2H4zm0 7h22v2H4z" />
            </svg>
          </button>
          <div className="logo-play-container">
            <Link to="/" className="viewtube-index">
              <img className="play-button" src={window.playIconUrl} alt="" />ViewTube
            </Link>
          </div>
        </section>
        <div className="search-container">
          <form className="search-container" onSubmit={this.search} role="search">
            <input className="search" type="search" aria-label="Search videos" placeholder="Search"
              onChange={e => this.setState({ search: e.target.value })}
              onFocus={() => this.props.spaceToPlay(false)} onBlur={() => this.props.spaceToPlay(true)}
              value={this.state.search} />
            <button className="button-search" type="submit" aria-label="Search"><SearchIcon /></button>
          </form>
        </div>
        {!window.viewtubeReadOnlyDemo && <section className="nav-right">
          <Link to={currentUser ? "/upload" : "/signin"} className="highlight-circle" aria-label="Upload a video">
            <img className="upload-right" src={window.uploadUrl} alt="" />
          </Link>
          {currentUser ? <DropdownContainer /> : <Link className="signin" to="/signin">SIGN IN</Link>}
        </section>}
        {window.viewtubeReadOnlyDemo && <p className="demo-note">Portfolio demo · Browse and watch sample videos. Uploads, sign-in and comments are local-only.</p>}
        {this.state.menuOpen && <div className="nav-drawer" onKeyDown={e => { if (e.key === "Escape") this.setState({ menuOpen: false }); }}><SidebarContainer /></div>}
      </header>
    );
  }
}

export default Greeting;
