import { connect } from "react-redux";
import { spaceToPlay } from "../../actions/ui_actions";
import Greeting from "./greeting";
import { withRouter } from "../../util/route_util";

const msp = (state) => ({
  currentUser: state.entities.users[state.session.id],
});

const mdp = (dispatch) => ({
  spaceToPlay: (boolean) => dispatch(spaceToPlay(boolean)),
});

export default withRouter(connect(msp, mdp)(Greeting));
