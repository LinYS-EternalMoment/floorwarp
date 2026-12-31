import bindAll from 'lodash.bindall';
import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';
import {connect} from 'react-redux';
import StudioView from '../tw-studioview/studioview.jsx';
import styles from './featured-projects.css';
import {setProjectId} from '../../lib/tw-navigation-utils.js';
import classNames from 'classnames';

const COMMUNITY_URL = 'https://4mumqsc269z7a.doubao.link/app/app_17mybgb9dbe';
const LOAD_TIMEOUT = 8000;

class FeaturedProjects extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleSelect',
            'handleOpenProjects',
            'handleRetry',
            'handleIdChange',
            'handleIdKeyDown',
            'handleOpenId'
        ]);
        this.state = {
            opened: false,
            transition: true,
            failed: false,
            retry: 0,
            id: ''
        };
    }
    componentDidMount () {
        this.startTimer();
    }
    componentDidUpdate (prevProps) {
        if (this.props.projectId === '0' && prevProps.projectId === null) {
            this.setState({
                opened: true,
                transition: false
            });
        }
    }
    componentWillUnmount () {
        this.stopTimer();
    }
    startTimer () {
        this.stopTimer();
        this.timer = setTimeout(() => {
            if (!this.state.opened) {
                this.setState({failed: true});
            }
        }, LOAD_TIMEOUT);
    }
    stopTimer () {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }
    handleSelect (id) {
        this.props.setProjectId(id);
    }
    handleOpenProjects () {
        this.setState({
            opened: true
        });
    }
    handleRetry () {
        this.startTimer();
        this.setState(prevState => ({
            failed: false,
            opened: false,
            retry: prevState.retry + 1
        }));
    }
    handleIdChange (e) {
        this.setState({id: e.target.value.replace(/\D/g, '')});
    }
    handleIdKeyDown (e) {
        if (e.key === 'Enter') {
            this.handleOpenId();
        }
    }
    handleOpenId () {
        if (this.state.id) {
            this.props.setProjectId(this.state.id);
        }
    }
    renderFallback () {
        return (
            <div className={styles.container}>
                <div className={styles.fallback}>
                    <div className={styles.fallbackTitle}>精选作品没取到</div>
                    <div className={styles.fallbackText}>
                        这里要连 Scratch 工作室，网络不通或地区受限时就一直拉不到。
                        可以直接粘贴项目 ID 打开，也可以去社区挑作品。
                    </div>
                    <div className={styles.fallbackRow}>
                        <input
                            className={styles.fallbackInput}
                            inputMode="numeric"
                            placeholder="项目 ID"
                            value={this.state.id}
                            onChange={this.handleIdChange}
                            onKeyDown={this.handleIdKeyDown}
                        />
                        <button
                            className={styles.fallbackBtn}
                            onClick={this.handleOpenId}
                        >打开</button>
                    </div>
                    <div className={styles.fallbackText}>
                        <a
                            href={COMMUNITY_URL}
                            rel="noopener noreferrer"
                            target="_blank"
                        >去 FloorWarp 社区</a>
                        <span> · </span>
                        <button
                            className={styles.linkBtn}
                            onClick={this.handleRetry}
                        >再试一次</button>
                    </div>
                </div>
            </div>
        );
    }
    render () {
        if (this.state.failed) {
            return this.renderFallback();
        }
        const opened = this.state.opened;
        return (
            <div className={styles.container}>
                <div
                    className={classNames(
                        styles.projects,
                        {
                            [styles.opened]: opened,
                            [styles.transition]: this.state.transition
                        }
                    )}
                >
                    <StudioView
                        key={this.state.retry}
                        id={this.props.studio}
                        onSelect={this.handleSelect}
                        placeholder={!opened}
                    />
                    {opened ? null : (
                        <div
                            className={styles.openerContainer}
                            onClick={this.handleOpenProjects}
                        >
                            <div className={styles.openerContent}>
                                <FormattedMessage
                                    defaultMessage="Click to view featured projects."
                                    description="Text to view featured projects"
                                    id="tw.viewFeaturedProjects"
                                />
                            </div>
                        </div>
                    )}
                </div>
                <div className={styles.footer}>
                    <a
                        target="_blank"
                        rel="noopener noreferrer"
                        href={`https://scratch.mit.edu/studios/${this.props.studio}/`}
                    >
                        <FormattedMessage
                            defaultMessage="View studio on Scratch."
                            description="Link to turbowarp featured projects studio"
                            id="tw.featuredProjectsStudio"
                        />
                    </a>
                </div>
            </div>
        );
    }
}

FeaturedProjects.propTypes = {
    setProjectId: PropTypes.func,
    projectId: PropTypes.string,
    studio: PropTypes.string
};

const mapStateToProps = state => ({
    projectId: state.scratchGui.projectState.projectId
});

const mapDispatchToProps = dispatch => ({
    setProjectId: projectId => setProjectId(dispatch, projectId)
});

export default connect(
    mapStateToProps,
    mapDispatchToProps
)(FeaturedProjects);
