import React from "react";
import { connect } from "react-redux";
import { Navigate, useLocation, useNavigate, useParams } from "react-router";

// The existing class components expect the old router's location, match and
// history props. Keep those props at a single compatibility boundary.
export function withRouter(Component) {
  function RoutedComponent(props) {
    const navigate = useNavigate();
    const location = useLocation();
    const params = useParams();
    const history = {
      replace(destination) {
        navigate(destination, { replace: true });
      },
      push(destination) {
        if (typeof destination === "string") {
          navigate(destination);
        } else {
          const { state, ...path } = destination;
          navigate(path, { state });
        }
      },
    };
    return <Component {...props} history={history} location={location} match={{ params }} />;
  }
  RoutedComponent.displayName = `withRouter(${Component.displayName || Component.name || "Component"})`;
  return RoutedComponent;
}

const Auth = ({ component: Component, loggedIn, ...props }) =>
  loggedIn ? <Navigate to="/" replace /> : <Component {...props} />;

const Protected = ({ component: Component, loggedIn, ...props }) =>
  loggedIn ? <Component {...props} /> : <Navigate to="/signin" replace />;

const mapStateToProps = (state) => ({ loggedIn: Boolean(state.session.id) });

export const AuthRoute = withRouter(connect(mapStateToProps)(Auth));
export const ProtectedRoute = withRouter(connect(mapStateToProps)(Protected));
