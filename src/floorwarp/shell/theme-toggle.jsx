import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {connect} from 'react-redux';

import {Theme} from '../../lib/themes';
import {persistTheme} from '../../lib/themes/themePersistance';
import {setTheme} from '../../reducers/theme';
import styles from './shell.css';

/**
 * 浅色 / 深色外观切换按钮。
 * 主题存放在 Redux（scratchGui.theme.theme），并由 TWThemeManagerHOC 应用到 :root 变量，
 * 因此三种外壳与 TurboWarp 原生界面会同时切换。
 */
const ThemeToggle = ({theme, onChangeTheme, className}) => {
    const dark = theme.gui === 'dark';
    const handleClick = () => {
        const next = theme.set('gui', dark ? 'light' : 'dark');
        persistTheme(next);
        onChangeTheme(next);
    };
    return (
        <button
            className={classNames(styles.themeToggle, className)}
            title={dark ? '切换到浅色外观' : '切换到深色外观'}
            type="button"
            onClick={handleClick}
        >
            <svg height="15" viewBox="0 0 20 20" width="15">
                {dark ? (
                    <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6">
                        <circle cx="10" cy="10" r="3.6" />
                        <path d="M10 2.6v1.8M10 15.6v1.8M2.6 10h1.8M15.6 10h1.8M4.8 4.8l1.3 1.3M13.9 13.9l1.3 1.3M15.2 4.8l-1.3 1.3M6.1 13.9l-1.3 1.3" />
                    </g>
                ) : (
                    <path d="M15.6 12.6A6.6 6.6 0 0 1 7.4 4.4a6.6 6.6 0 1 0 8.2 8.2z" fill="currentColor" />
                )}
            </svg>
        </button>
    );
};

ThemeToggle.propTypes = {
    className: PropTypes.string,
    onChangeTheme: PropTypes.func.isRequired,
    theme: PropTypes.instanceOf(Theme)
};

ThemeToggle.defaultProps = {
    theme: Theme.light
};

const mapStateToProps = state => ({
    theme: state.scratchGui.theme.theme
});

const mapDispatchToProps = dispatch => ({
    onChangeTheme: theme => dispatch(setTheme(theme))
});

export default connect(mapStateToProps, mapDispatchToProps)(ThemeToggle);
