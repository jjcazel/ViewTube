import React from "react";
import { withRouter } from "../../util/route_util";

class Dropdown extends React.Component {
  constructor(props) {
    super(props);

    this.state = {
      displayMenu: false,
    };

    this.menu = React.createRef();
    this.trigger = React.createRef();
    this.showDropdownMenu = this.showDropdownMenu.bind(this);
    this.hideDropdownMenu = this.hideDropdownMenu.bind(this);
    this.logout = this.logout.bind(this);
  }

  componentDidMount() {
    document.addEventListener("pointerdown", this.handleOutside);
  }

  componentWillUnmount() {
    document.removeEventListener("pointerdown", this.handleOutside);
  }

  handleOutside = event => {
    if (this.state.displayMenu && !this.menu.current?.contains(event.target)) this.setState({ displayMenu: false });
  };

  showDropdownMenu(event) {
    event.preventDefault();
    this.setState({ displayMenu: !this.state.displayMenu });
  }

  hideDropdownMenu(e) {
    e.preventDefault();
    this.setState({ displayMenu: false });
  }
  logout(e) {
    e.stopPropagation();
    this.props.logout().then(() => this.props.history.push("/"));
  }

  render() {
    return (
      <div>
        <div ref={this.menu} className="signin-cont" onKeyDown={e => { if (e.key === "Escape" && this.state.displayMenu) { this.setState({ displayMenu: false }); this.trigger.current?.focus(); } }}>
          <button ref={this.trigger} className="signin" type="button" onClick={this.showDropdownMenu} aria-expanded={this.state.displayMenu} aria-label="Account menu">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
            </svg>
            <div className="user-email">{this.props.currentUser.email}</div>
          </button>

          {this.state.displayMenu ? (
            <ul className="dropdown">
              <div className="drop-top">
                <div className="comment-input-icon">
                  <i className="fas fa-user-circle"></i>
                </div>
                <div className="user-drop-info">
                  <li className="drop-name">
                    {this.props.currentUser.first_name}{" "}
                    {this.props.currentUser.last_name}
                  </li>
                  <li className="drop-email">{this.props.currentUser.email}</li>
                </div>
              </div>
              <div className="drop-bottom">
                <li className="signout">
                  <i className="fab fa-linkedin"></i>
                  <a
                    className="linked"
                    target="_blank"
                    rel="noopener noreferrer"
                    href="https://www.linkedin.com/in/jared-cazel-ab84a695/"

                  >
                    Jared's LinkedIn
                  </a>
                </li>
                <li className="signout">
                  <i className="fab fa-github-square"></i>
                  <a
                    className="git"
                    target="_blank"
                    rel="noopener noreferrer"
                    href="https://github.com/jjcazel"

                  >
                    Jared's GitHub
                  </a>
                </li>
                <li className="signout">
                  <i className="fas fa-folder-open"></i>
                  <a
                    className="folder"
                    target="_blank"
                    rel="noopener noreferrer"
                    href="https://jaredcazel.com"

                  >
                    Jared's Site
                  </a>
                </li>
                <li><button type="button" className="signout signout-button" onClick={this.logout}><i aria-hidden="true" className="fas fa-sign-out-alt"></i><strong className="git">Sign out</strong></button></li>
              </div>
            </ul>
          ) : null}
        </div>
      </div>
    );
  }
}

export default withRouter(Dropdown);
