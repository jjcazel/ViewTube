import React from "react";
import {
  acct_validation,
  receiveErrors,
  clearErrors,
} from "../../actions/session_actions";
import { connect } from "react-redux";
import { Link } from "react-router";
import { faExclamationCircle } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

const msp = (state) => {
  let errors;
  if (state.errors.session) {
    errors = state.errors.session;
  } else {
    errors = [];
  }

  return {
    errors,
  };
};

const mdp = (dispatch) => ({
  action: (id) => dispatch(acct_validation(id)),
  receiveErrors: (errors) => dispatch(receiveErrors(errors)),
  clearErrors: () => dispatch(clearErrors()),
});

class EmailForm extends React.Component {
  constructor(props) {
    super(props);
    const previousEmail = props.location.state?.email;
    this.state = { identifier: typeof previousEmail === "string" ? previousEmail : "", errors: "" };
    this.emailInput = React.createRef();
    this.update = this.update.bind(this);
    this.handleSubmit = this.handleSubmit.bind(this);
    this.handleEnterPress = this.handleEnterPress.bind(this);
    this.renderErrors = this.renderErrors.bind(this);
  }

  update(e) {
    this.setState({ identifier: e.target.value });
  }

  componentDidMount() {
    this.props.clearErrors();
    if (this.props.location.state?.focusEmail) this.emailInput.current?.focus();
  }

  componentWillUnmount() {
    this.props.clearErrors();
  }

  handleSubmit(e) {
    e.preventDefault();
    this.props.action(this.state).then(({ identifier }) => {
      if (identifier) {
        this.props.history.push({ pathname: "/login", state: this.state.identifier.trim() });
      } else {
        this.props.receiveErrors(["Enter a valid email address."]);
      }
    }).catch(() => this.props.receiveErrors(["Could not continue. Please try again."]));
  }

  handleEnterPress(e) {
    if (e.keyCode === 13) {
      e.preventDefault();
      this.handleSubmit(e);
    }
  }

  renderErrors() {
    return (
      <ul role="alert">
        {this.props.errors.map((error, i) => (
          <li className="error" key={`error-${i}`}>
            <div className="error">
              <FontAwesomeIcon icon={faExclamationCircle} />
              <div className="err-message">{error}</div>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  render() {
    return (
      <div className="email-form">
        <form className="email-form-container" onSubmit={this.handleSubmit}>
          <h2 className="logo-placeholder">
            {" "}
            <img className="logo" src={window.logoUrl} />{" "}
          </h2>
          <h2 className="other-text-email">Sign in</h2>

          <h3 className="other-text-email-cont">to continue to ViewTube</h3>
          <div className="bottom-form">
            <label className="input-label">
              <input
                ref={this.emailInput}
                className="input-field-email"
                onKeyDown={this.handleEnterPress}
                type="email"
                aria-label="Email"
                autoComplete="email"
                placeholder="Email"
                value={this.state.identifier}
                onChange={this.update}
              />
            </label>

            {this.renderErrors()}
            <span className="plain-text">
              {window.viewtubeRestrictedDemo ? "Use the test credentials provided by the owner." : "Use your ViewTube email address to continue."}{" "}
            </span>

            <span className="span-buttons">
              {!window.viewtubeRestrictedDemo && <Link className="create-link" to="/signup">
                Create account
              </Link>}
              <input className="next" type="submit" value="Next" />
            </span>
          </div>
        </form>
      </div>
    );
  }
}

export default connect(msp, mdp)(EmailForm);
