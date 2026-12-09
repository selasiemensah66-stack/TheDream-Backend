
const express = require('express');
const router = express.Router();

const {
  CognitoIdentityProviderClient,
  SignUpCommand,
  InitiateAuthCommand,
  ConfirmSignUpCommand,
  ResendConfirmationCodeCommand
} = require('@aws-sdk/client-cognito-identity-provider');

const client = new CognitoIdentityProviderClient({
  region: process.env.AWS_REGION || 'us-east-1'
});

// SIGNUP
router.post('/signup', async (req, res) => {
  const { email, password, name } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      message: 'Email and password required'
    });
  }

  try {
    const command = new SignUpCommand({
      ClientId: process.env.COGNITO_CLIENT_ID,
      Username: email,
      Password: password,
      UserAttributes: [
        { Name: 'email', Value: email },
        { Name: 'name', Value: name || email }
      ]
    });

    const response = await client.send(command);

    res.status(201).json({
      message: 'Account created. Check your email for the verification code.',
      email: email,
      confirmed: response.UserConfirmed
    });

  } catch (err) {
    console.error('Signup error:', err);
    res.status(400).json({
      message: err.message
    });
  }
});

// CONFIRM EMAIL VERIFICATION CODE
router.post('/confirm', async (req, res) => {
  const { email, code } = req.body;

  if (!email || !code) {
    return res.status(400).json({
      message: 'Email and verification code are required'
    });
  }

  try {
    const command = new ConfirmSignUpCommand({
      ClientId: process.env.COGNITO_CLIENT_ID,
      Username: email,
      ConfirmationCode: code.trim()
    });

    await client.send(command);

    res.json({
      message: 'Email verified successfully. You can now log in.',
      confirmed: true
    });

  } catch (err) {
    console.error('Confirmation error:', err);
    res.status(400).json({
      message: err.message
    });
  }
});

// RESEND VERIFICATION CODE
router.post('/resend-code', async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({
      message: 'Email is required'
    });
  }

  try {
    const command = new ResendConfirmationCodeCommand({
      ClientId: process.env.COGNITO_CLIENT_ID,
      Username: email
    });

    await client.send(command);

    res.json({
      message: 'A new verification code has been sent to your email.'
    });

  } catch (err) {
    console.error('Resend code error:', err);
    res.status(400).json({
      message: err.message
    });
  }
});

// LOGIN
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      message: 'Email and password required'
    });
  }

  try {
    const command = new InitiateAuthCommand({
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: process.env.COGNITO_CLIENT_ID,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password
      }
    });

    const response = await client.send(command);

    res.json({
      token: response.AuthenticationResult.AccessToken,
      refreshToken: response.AuthenticationResult.RefreshToken
    });

  } catch (err) {
    console.error('Login error:', err);
    res.status(401).json({
      message: err.message
    });
  }
});

module.exports = router;
