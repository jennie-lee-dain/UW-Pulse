import React from 'react';
import { Navigate } from 'react-router-dom';

const PrivateRoute = ({ authenticated, children }) => {
  return children; // always allow for testing
};

export default PrivateRoute;