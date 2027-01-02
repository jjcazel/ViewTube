import React from "react";
import { Link } from "react-router";
import DropdownContainer from "./dropdown_container";
import SidebarContainer from "../Sidebar/sidebar_container";
import Appearance, { ThemeToggle } from "../appearance";

const SearchIcon = () => (
  <svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <circle cx="10" cy="10" r="7" /><line x1="14" y1="14" x2="20" y2="20" />
  </svg>
);

class Greeting extends React.Component {
  static contextType = Appearance;
  media = window.matchMedia("(max-width: 560px)");
  state = { search: new URLSearchParams(this.props.location.search).get("q") || "", menuOpen: false, compact: this.media.matches };
  navButton = React.createRef();

  componentDidMount() {
    this.media.addEventListener("change", this.resize);
    document.addEventListener("keydown", this.handleEscape);
  }
  componentWillUnmount() {
    this.media.removeEventListener("change", this.resize);
    document.removeEventListener("keydown", this.handleEscape);
  }
  componentDidUpdate(prevProps) {
    if (prevProps.location.pathname !== this.props.location.pathname || prevProps.location.search !== this.props.location.search) {
      this.setState({ search: new URLSearchParams(this.props.location.search).get("q") || "", menuOpen: false });
    }
  }

  resize = event => this.setState({ compact: event.matches, menuOpen: false });
  inlineNav = () => !this.state.compact && ["/", "/search"].includes(this.props.location.pathname);

  closeDrawer = (focus = true) => {
    this.setState({ menuOpen: false });
    if (focus) this.navButton.current?.focus();
  };
  handleEscape = event => {
    if (event.key === "Escape" && this.state.menuOpen) this.closeDrawer();
  };
  toggleMenu = () => {
    if (this.inlineNav()) this.context.toggleSidebar();
    else this.setState(state => ({ menuOpen: !state.menuOpen }));
  };

  search = (e) => {
    e.preventDefault();
    const query = this.state.search.trim();
    this.props.history.push(query ? "/search?" + new URLSearchParams({ q: query }) : "/");
    this.closeDrawer(false);
  };

  render() {
    const { currentUser } = this.props;
    const inline = this.inlineNav();
    const expanded = inline ? this.context.sidebarExpanded : this.state.menuOpen;
    return (
      <header className="navbar-container">
        <section className="nav-left">
          <button ref={this.navButton} className="icon-button" type="button" aria-label="Navigation" title={expanded ? "Collapse navigation" : "Expand navigation"} aria-expanded={expanded}
            aria-controls={inline ? "navigation-sidebar" : this.state.menuOpen ? "navigation-drawer" : undefined} onClick={this.toggleMenu}>
            <svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 30 30">
              <path fill="currentColor" d="M4 8h22v2H4zm0 7h22v2H4zm0 7h22v2H4z" />
            </svg>
          </button>
          <div className="logo-play-container">
            <Link to="/" className="viewtube-index" onClick={() => this.closeDrawer(false)}>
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
        <section className="nav-right">
          <ThemeToggle />
          {!window.viewtubeReadOnlyDemo && <>
            <Link to={currentUser ? "/upload" : "/signin"} state={currentUser ? { background: this.props.location } : undefined} className="highlight-circle upload-link" title="Upload a video" aria-label="Upload a video">
              <svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 9 5-3v12l-5-3M7 12h5m-2.5-2.5v5"/></svg>
            </Link>
            {currentUser ? <DropdownContainer /> : <Link className="signin" to="/signin">SIGN IN</Link>}
          </>}
        </section>
        {window.viewtubeRestrictedDemo && <p className="demo-note">Public video demo · Sign in with authorized test credentials to upload or interact.</p>}
        {window.viewtubeReadOnlyDemo && <p className="demo-note">Portfolio demo · Browse and watch sample videos. Uploads, sign-in and comments are local-only.</p>}
        {!inline && this.state.menuOpen && <>
          <div className="nav-drawer-overlay" aria-hidden="true" onClick={() => this.closeDrawer()} />
          <div className="nav-drawer"><SidebarContainer expanded drawer onNavigate={() => this.closeDrawer(false)} /></div>
        </>}
      </header>
    );
  }
}

export default Greeting;
