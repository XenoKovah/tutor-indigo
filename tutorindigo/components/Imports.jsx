import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import Cookies from 'universal-cookie';
import { HexColorPicker } from 'react-colorful';

import { getConfig } from '@edx/frontend-platform';
import { fetchAuthenticatedUser, getAuthenticatedHttpClient, getAuthenticatedUser } from '@edx/frontend-platform/auth';
import {
  ActionRow, Alert, Badge, breakpoints, Button, Card, Form, Icon, ModalPopup, Spinner, StatefulButton, useMediaQuery,
} from '@openedx/paragon';
import {
  Calendar, Edit, Error as ErrorIcon, Nightlight, WarningFilled, WbSunny,
} from '@openedx/paragon/icons';
import {
  defineMessages, FormattedMessage, getMessages, useIntl,
} from '@edx/frontend-platform/i18n';

// @openedx/frontend-base-compat stands in for @edx/frontend-platform in
// frontend-base site builds and exports only ".", "./auth" and "./i18n".
// logError lives behind "./logging", so shim it rather than import it.
const logError = (error) => { console.error(error); };
