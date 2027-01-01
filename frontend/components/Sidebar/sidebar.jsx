import React from "react";
import { NavLink, Link, useLocation } from "react-router";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHouse, faCodeBranch, faUserCircle, faVideo } from "@fortawesome/free-solid-svg-icons";
import { useAppearance } from "../appearance";

const SideBar = ({ currentUser, expanded: expandedOverride, onNavigate, drawer = false }) => {
  const { sidebarExpanded } = useAppearance();
  const location = useLocation();
  const expanded = expandedOverride ?? sidebarExpanded;

  const content = (label, icon) => <>
    <span className="side-bar-icon" aria-hidden="true">{icon}</span>
    <span className="side-bar-text">{label}</span>
  </>;
  const glyph = icon => <FontAwesomeIcon icon={icon} />;
  const external = (url, label, icon) => <a className="side-bar-links-wrap side-bar-link-box" href={url} target="_blank" rel="noopener noreferrer" title={label} onClick={onNavigate}>{content(label, icon)}</a>;

  return (
    <aside className={`side-bar-whole ${expanded ? "expanded" : "collapse"}`} id={drawer ? "navigation-drawer" : "navigation-sidebar"}>
      <nav className="side-bar-links" aria-label="ViewTube navigation">
        <NavLink end to="/" className="side-bar-links-wrap side-bar-link-box" title="Home" onClick={onNavigate}>{content("Home", glyph(faHouse))}</NavLink>
        {!window.viewtubeReadOnlyDemo && <Link className="side-bar-links-wrap side-bar-link-box" to={currentUser ? "/upload" : "/signin"}
          state={currentUser ? { background: location } : undefined} title="Upload" onClick={onNavigate}>{content("Upload", glyph(faVideo))}</Link>}
        <div className="sidebar-divider" />
        {external("https://github.com/jjcazel", "GitHub", glyph(faCodeBranch))}
        {external("https://www.linkedin.com/in/jared-cazel-ab84a695/", "LinkedIn", <span className="linkedin-icon">in</span>)}
        {external("https://jaredcazel.com/", "Author's site", glyph(faUserCircle))}
      </nav>
    </aside>
  );
};

export default SideBar;
