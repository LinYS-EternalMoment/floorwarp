import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {connect} from 'react-redux';

import {setProjectTitle} from '../../reducers/project-title';
import styles from './shell.css';

/** 三种界面模式共用的立方体标志 */
export const BrandCube = ({className}) => (
    <svg className={className} viewBox="0 0 24 24">
        <path d="M12 2 21 7.5v9L12 22 3 16.5v-9z" fill="#855cd6" />
        <path d="M12 2 21 7.5 12 13 3 7.5z" fill="#b39ded" />
        <path d="M12 13v9L3 16.5v-9z" fill="#6a42b8" />
    </svg>
);

BrandCube.propTypes = {className: PropTypes.string};
BrandCube.defaultProps = {className: ''};

/**
 * 顶栏上的项目名。三种模式共用同一个 Redux 字段，
 * 改完之后文档标题、保存文件名、Git 提交信息都会跟着更新。
 */
class ProjectTitleField extends React.Component {
    constructor (props) {
        super(props);
        this.state = {draft: props.title || ''};
        this.focused = false;
        this.handleChange = this.handleChange.bind(this);
        this.handleFocus = this.handleFocus.bind(this);
        this.handleBlur = this.handleBlur.bind(this);
        this.handleKeyDown = this.handleKeyDown.bind(this);
    }
    componentDidMount () {
        this.syncWindowTitle(this.props.title);
    }
    componentDidUpdate (prevProps) {
        if (prevProps.title !== this.props.title) this.syncWindowTitle(this.props.title);
        if (!this.focused && prevProps.title !== this.props.title) {
            this.setState({draft: this.props.title || ''});
        }
    }
    /** 改完项目名，任务栏与窗口标题也跟着变，重命名才有「确实生效了」的反馈 */
    syncWindowTitle (title) {
        if (typeof document === 'undefined') return;
        document.title = title ? `${title} - FloorWarp` : 'FloorWarp';
    }
    commit () {
        const next = String(this.state.draft || '').trim();
        this.setState({draft: next});
        if (next && next !== this.props.title) this.props.onSubmit(next);
    }
    handleChange (event) {
        this.setState({draft: event.target.value});
    }
    handleFocus () {
        this.focused = true;
    }
    handleBlur () {
        this.focused = false;
        this.commit();
    }
    handleKeyDown (event) {
        if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
        } else if (event.key === 'Escape') {
            event.preventDefault();
            this.setState({draft: this.props.title || ''});
            this.focused = false;
            event.currentTarget.blur();
        }
    }
    render () {
        const {className} = this.props;
        return (
            <input
                className={classNames(styles.titleField, className)}
                maxLength="80"
                placeholder="未命名项目"
                title="点击重命名当前项目"
                type="text"
                value={this.state.draft}
                onBlur={this.handleBlur}
                onChange={this.handleChange}
                onFocus={this.handleFocus}
                onKeyDown={this.handleKeyDown}
            />
        );
    }
}

ProjectTitleField.propTypes = {
    className: PropTypes.string,
    title: PropTypes.string,
    onSubmit: PropTypes.func.isRequired
};

ProjectTitleField.defaultProps = {
    className: '',
    title: ''
};

const mapStateToProps = state => ({
    title: state.scratchGui.projectTitle
});

const mapDispatchToProps = dispatch => ({
    onSubmit: title => dispatch(setProjectTitle(title))
});

export const ProjectTitle = connect(
    mapStateToProps,
    mapDispatchToProps
)(ProjectTitleField);
