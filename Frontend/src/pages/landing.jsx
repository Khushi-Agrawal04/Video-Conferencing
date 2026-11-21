import React, { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../contexts/AuthContext';
import { generateMeetingCode } from '../utils/meetingId';
import "../App.css";

export default function LandingPage() {
  const router = useNavigate();
  const { user } = useContext(AuthContext);

  const handleGuestJoin = () => {
    const code = generateMeetingCode();
    router(`/${code}`);
  };

  return (
    <div className='landingPageContainer'>
      <nav>
        <div className='navHeader'>
          <h2>RoomVerse</h2>
        </div>
        <div className='navlist'>
          <p onClick={handleGuestJoin}>Join as Guest</p>
          {user ? (
            <div onClick={() => router('/home')} role='button'>
              <p>Dashboard</p>
            </div>
          ) : (
            <>
              <p onClick={() => router('/auth')}>Register</p>
              <div onClick={() => router('/auth')} role='button'>
                <p>Login</p>
              </div>
            </>
          )}
        </div>
      </nav>

      <div className="landingMainContainer">
        <div>
          <h1><span style={{color: "#FF9839"}}>Connect</span> with your loved Ones</h1>
          <p>Crystal clear video calls, screen sharing, and real-time collaboration right from your browser.</p>
          <div role='button'>
            <Link to={user ? "/home" : "/auth"}>
              {user ? "Go to Dashboard" : "Get Started"}
            </Link>
          </div>
        </div>
        <div>
          <img src='/mobile.png' alt='RoomVerse Mobile Preview' />
        </div>
      </div>
    </div>
  );
}
