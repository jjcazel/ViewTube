import React from "react";
import { Link, Navigate } from "react-router";
import {
  login,
  receiveErrors,
  receiveUserEmail,
  clearErrors,
} from "../../actions/session_actions";
import { connect } from "react-redux";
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
    // email: state.userEmail.email
  };
};

const mdp = (dispatch) => ({
  receiveUserEmail: (email) => dispatch(receiveUserEmail(email)),
  action: (user) => dispatch(login(user)),
  receiveErrors: (errors) => dispatch(receiveErrors(errors)),
  clearErrors: () => dispatch(clearErrors()),
});

class PasswordForm extends React.Component {
  constructor(props) {
    super(props);
    const email = typeof props.location.state === "string" ? props.location.state : "";
    this.state = { email, password: "", errors: "" };
    this.update = this.update.bind(this);
    this.handleSubmit = this.handleSubmit.bind(this);
    this.handleEnterPress = this.handleEnterPress.bind(this);
    this.renderErrors = this.renderErrors.bind(this);
  }

  componentDidMount() {
    this.props.clearErrors();
  }

  componentWillUnmount() {
    this.props.clearErrors();
  }

  update(e) {
    this.setState({ password: e.target.value });
  }

  handleSubmit(e) {
    e.preventDefault();
    this.props.action(this.state).then((success) => {
      // Do not copy passwords into browser history state.
      if (success) this.props.history.push("/");
    });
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
    if (!this.state.email) return <Navigate to="/signin" replace />;
    return (
      <div className="email-form">
        <form className="email-form-container" onSubmit={this.handleSubmit}>
          <p className="logo">
            <img className="logo" src={window.logoUrl} />
          </p>
          <h2 className="other-text-email">Welcome</h2>
          <br />

          <div className="other-text-email-2-container email-change-row">
            <div className="other-text-email-2">{this.state.email}</div>
            <Link className="change-email-link" to="/signin" replace
              state={{ email: this.state.email, focusEmail: true }}>Change email</Link>
          </div>

          <label className="input-label">
            <input
              className="input-field-email"
              onKeyDown={this.handleEnterPress}
              type="password"
              aria-label="Password"
              autoComplete="current-password"
              placeholder="Password"
              value={this.state.password}
              onChange={this.update}
            />
          </label>

          {this.renderErrors()}

          <span className="span-buttons">
            <Link className="create-link" to="/signin" replace state={{ email: this.state.email, focusEmail: true }}>← Back</Link>
            <input className="next" type="submit" value="Next" />
          </span>
        </form>
      </div>
    );
  }
}

export default connect(msp, mdp)(PasswordForm);
